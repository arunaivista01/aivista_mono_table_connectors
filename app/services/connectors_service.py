from __future__ import annotations

import secrets
import string
from typing import Any

from app.config.settings import Settings
from app.middleware.error_handler import conflict_error, not_found_error, validation_error
from app.models.domain import Item, ItemStatus
from app.repositories.item_events_repository import ItemEventsRepository
from app.repositories.items_repository import ItemsRepository
from app.repositories.registries_repository import RegistriesRepository
from app.services.catalog_service import CatalogService
from app.services.validation_service import ValidationService

ALLOWED_STATUSES: set[str] = {"DRAFT", "PUBLISHING", "PUBLISHED", "ERROR", "DELETED"}
IMMUTABLE_PATCH_FIELDS = {
    "id",
    "version",
    "sub_type_version",
    "status",
    "runtime_ref",
    "status_detail",
    "author",
    "published_by",
    "published_at",
    "created_at",
    "updated_at",
}


class ConnectorsService:
    def __init__(
        self,
        items: ItemsRepository,
        registries: RegistriesRepository,
        events: ItemEventsRepository,
        validation: ValidationService,
        catalog: CatalogService,
        settings: Settings,
    ) -> None:
        self.items = items
        self.registries = registries
        self.events = events
        self.validation = validation
        self.catalog = catalog
        self.settings = settings

    async def create_or_update(self, input: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        self._reject_non_connector_type(input.get("type"))
        self._reject_caller_sub_type_version(input)
        self.validation.validate_connector_dependencies_empty(input.get("dependencies"))

        registry_id = self._required_string(input.get("registry_id"), "registry_id is required")
        await self._require_active_registry(registry_id)

        if not input.get("id"):
            item = await self._create_new_connector(input, registry_id)
            return 201, self._mutation_response(item)

        id = self._required_string(input.get("id"), "id is required")
        latest = await self.items.find_latest_connector_by_id(id)
        if not latest:
            raise not_found_error(f"Connector not found: {id}")

        if latest.status == "PUBLISHING":
            raise conflict_error("Cannot create or update while latest version is PUBLISHING")
        if latest.status == "DELETED":
            raise conflict_error("Cannot create version from deleted item")

        if latest.status in {"DRAFT", "ERROR"}:
            if latest.registry_id != registry_id:
                raise conflict_error("registry_id does not match latest connector version")
            item = await self._update_existing_draft_or_error(latest, input)
            return 200, self._mutation_response(item)

        item = await self._create_draft_from_published_latest(latest, input, registry_id)
        return 201, self._mutation_response(item)

    async def list(self, query: dict[str, Any]) -> list[Item]:
        registry_id = self._required_string(query.get("registry_id"), "registry_id is required")
        filters = {
            "registry_id": registry_id,
            "statuses": self._parse_statuses(query.get("status")),
            "id": self._optional_string(query.get("id")),
            "config_key": self._optional_string(query.get("config_key")),
            "status_detail": self._optional_string(query.get("status_detail")),
        }
        return await self.items.list_connectors(filters)

    async def get(self, id: str, version: int, query: dict[str, Any]) -> Item:
        registry_id = self._required_string(query.get("registry_id"), "registry_id is required")
        item = await self.items.find_connector_by_id_version(id, version, registry_id)
        if not item:
            raise not_found_error(f"Connector not found: {id}:{version}")
        return item

    async def versions(self, id: str, query: dict[str, Any]) -> list[Item]:
        registry_id = self._required_string(query.get("registry_id"), "registry_id is required")
        return await self.items.list_connector_versions(id, registry_id)

    async def update(self, id: str, version: int, input: dict[str, Any], query: dict[str, Any]) -> dict[str, Any]:
        registry_id = self._registry_id_from_input_or_query(input, query)
        item = await self._require_connector(id, version, registry_id)
        self._assert_editable(item.status, "update")
        self._reject_immutable_patch_fields(input)
        self.validation.validate_connector_dependencies_empty(input.get("dependencies"))

        fields = self._build_update_fields(item, input)
        if not fields:
            return self._mutation_response(item)

        updated = await self.items.update_draft_fields(id, version, fields)
        if not updated:
            raise not_found_error(f"Connector not found: {id}:{version}")
        return self._mutation_response(updated)

    async def soft_delete(self, id: str, version: int, input: dict[str, Any], query: dict[str, Any]) -> dict[str, Any]:
        registry_id = self._registry_id_from_input_or_query(input, query)
        item = await self._require_connector(id, version, registry_id)
        self._assert_editable(item.status, "delete")

        deleted = await self.items.soft_delete(id, version)
        if not deleted:
            raise not_found_error(f"Connector not found: {id}:{version}")
        return {**self._mutation_response(deleted), "message": "Deleted"}

    async def soft_delete_from_body(self, input: dict[str, Any]) -> dict[str, Any]:
        id = self._required_string(input.get("id"), "id is required")
        version = self._required_version(input.get("version"))
        return await self.soft_delete(id, version, input, {})

    async def create_from_version(self, id: str, version: int, input: dict[str, Any]) -> dict[str, Any]:
        registry_id = self._required_string(input.get("registry_id"), "registry_id is required")
        await self._require_active_registry(registry_id)

        source = await self.items.find_by_id_version(id, version)
        if not source or source.type != "connector":
            raise not_found_error(f"Connector not found: {id}:{version}")
        if source.status != "PUBLISHED":
            raise conflict_error("Create-from-version requires a PUBLISHED connector source")

        created = await self.items.create(
            self._build_create_record(
                id=id,
                version=(await self.items.get_max_version(id)) + 1,
                registry_id=registry_id,
                name=source.name,
                description=source.description,
                sub_type=source.sub_type,
                sub_type_version=source.sub_type_version,
                config=source.config,
                author=self._optional_string(input.get("author")) or self.settings.default_actor,
            )
        )
        return self._mutation_response(created)

    async def request_publish(self, id: str, version: int, input: dict[str, Any]) -> tuple[dict[str, Any], str]:
        registry_id = self._required_string(input.get("registry_id"), "registry_id is required")
        await self._require_active_registry(registry_id)
        item = await self._require_connector(id, version, registry_id)

        if item.status not in {"DRAFT", "ERROR"}:
            raise conflict_error("Only DRAFT or ERROR connectors can be published", {"status": item.status})

        self.validation.validate_connector_config(item.sub_type, item.config)
        self._ensure_stored_dependencies_empty(item.dependencies)
        self._read_connector_publish_handler(item.sub_type)

        publishing = await self.items.set_publishing(id, version)
        if not publishing:
            raise not_found_error(f"Connector not found: {id}:{version}")

        user_id = self._optional_string(input.get("user_id")) or self.settings.default_actor
        return self._mutation_response(publishing), user_id

    async def process_publish(self, id: str, version: int, user_id: str) -> None:
        item = await self.items.find_by_id_version(id, version)
        if not item or item.type != "connector":
            raise not_found_error(f"Connector not found: {id}:{version}")

        try:
            if item.config.get("simulate_validation_failure") is True:
                raise validation_error("Connector validation failed: simulated validation failure")

            self.validation.validate_connector_config(item.sub_type, item.config)
            self._ensure_stored_dependencies_empty(item.dependencies)
            self._read_connector_publish_handler(item.sub_type)

            await self.items.mark_published(id, version, user_id, None)
            await self.events.create(
                {
                    "item_id": id,
                    "item_version": version,
                    "user_id": user_id,
                    "event_type": "publish_succeeded",
                    "message": "Connector published successfully",
                }
            )
        except Exception as exc:
            message = str(exc)
            await self.items.mark_error(id, version, message)
            await self.events.create(
                {
                    "item_id": id,
                    "item_version": version,
                    "user_id": user_id,
                    "event_type": "publish_failed",
                    "message": message,
                }
            )

    async def _create_new_connector(self, input: dict[str, Any], registry_id: str) -> Item:
        sub_type = self._required_string(input.get("sub_type"), "sub_type is required")
        config = self._required_object(input.get("config"), "config is required")
        sub_type_version = self.validation.get_connector_sub_type_version(sub_type)
        self.validation.validate_connector_config(sub_type, config)

        for attempt in range(3):
            try:
                return await self.items.create(
                    self._build_create_record(
                        id=self._generate_connector_id(sub_type),
                        version=1,
                        registry_id=registry_id,
                        name=self._required_string(input.get("name"), "name is required"),
                        description=self._nullable_string(input.get("description")),
                        sub_type=sub_type,
                        sub_type_version=sub_type_version,
                        config=config,
                        author=self._optional_string(input.get("author")) or self.settings.default_actor,
                    )
                )
            except Exception as exc:
                if not _is_unique_violation(exc) or attempt == 2:
                    raise
        raise conflict_error("Unable to generate a unique connector id")

    async def _update_existing_draft_or_error(self, item: Item, input: dict[str, Any]) -> Item:
        if input.get("sub_type") is not None and input.get("sub_type") != item.sub_type:
            raise validation_error("sub_type is immutable for connectors")
        fields = self._build_update_fields(item, input)
        if not fields:
            return item
        updated = await self.items.update_draft_fields(item.id, item.version, fields)
        if not updated:
            raise not_found_error(f"Connector not found: {item.id}:{item.version}")
        return updated

    async def _create_draft_from_published_latest(self, item: Item, input: dict[str, Any], registry_id: str) -> Item:
        if input.get("sub_type") is not None and input.get("sub_type") != item.sub_type:
            raise validation_error("sub_type cannot change when creating a new connector version")
        config = (
            item.config
            if input.get("config") is None
            else self._required_object(input.get("config"), "config must be an object")
        )
        self.validation.validate_connector_config(item.sub_type, config)

        return await self.items.create(
            self._build_create_record(
                id=item.id,
                version=(await self.items.get_max_version(item.id)) + 1,
                registry_id=registry_id,
                name=self._optional_string(input.get("name")) or item.name,
                description=(
                    item.description
                    if "description" not in input
                    else self._nullable_string(input.get("description"))
                ),
                sub_type=item.sub_type,
                sub_type_version=item.sub_type_version,
                config=config,
                author=self._optional_string(input.get("author")) or self.settings.default_actor,
            )
        )

    def _build_update_fields(self, item: Item, input: dict[str, Any]) -> dict[str, Any]:
        fields: dict[str, Any] = {}
        if "name" in input and input.get("name") is not None:
            fields["name"] = self._required_string(input.get("name"), "name must be a non-empty string")
        if "description" in input:
            fields["description"] = self._nullable_string(input.get("description"))
        if "config" in input and input.get("config") is not None:
            sent_config = self._required_object(input.get("config"), "config must be an object")
            merged_config = {**item.config, **sent_config}
            self.validation.validate_connector_config(item.sub_type, merged_config)
            fields["config"] = merged_config
        return fields

    def _build_create_record(
        self,
        *,
        id: str,
        version: int,
        registry_id: str,
        name: str,
        description: str | None,
        sub_type: str,
        sub_type_version: int,
        config: dict[str, Any],
        author: str,
    ) -> dict[str, Any]:
        return {
            "id": id,
            "version": version,
            "name": name,
            "description": description,
            "type": "connector",
            "sub_type": sub_type,
            "registry_id": registry_id,
            "sub_type_version": sub_type_version,
            "status": "DRAFT",
            "config": config,
            "dependencies": [],
            "runtime_ref": None,
            "status_detail": None,
            "author": author,
            "published_by": None,
            "published_at": None,
        }

    async def _require_active_registry(self, registry_id: str):
        registry = await self.registries.find_active_by_id(registry_id)
        if not registry or registry.status != "ACTIVE":
            raise validation_error(f"Registry must exist and be ACTIVE: {registry_id}")
        return registry

    async def _require_connector(self, id: str, version: int, registry_id: str) -> Item:
        item = await self.items.find_connector_by_id_version(id, version, registry_id)
        if not item:
            raise not_found_error(f"Connector not found: {id}:{version}")
        return item

    def _assert_editable(self, status: ItemStatus, action: str) -> None:
        if status not in {"DRAFT", "ERROR"}:
            verb = "deleted" if action == "delete" else "updated"
            raise conflict_error(f"Only DRAFT or ERROR connectors can be {verb}", {"status": status})

    def _reject_non_connector_type(self, value: Any) -> None:
        if value is not None and value != "connector":
            raise validation_error("Connector APIs only accept type = connector")

    def _reject_caller_sub_type_version(self, input: dict[str, Any]) -> None:
        if input.get("sub_type_version") is not None:
            raise validation_error(
                "sub_type_version is read from the configured connector catalog and must not be provided"
            )

    def _reject_immutable_patch_fields(self, input: dict[str, Any]) -> None:
        self._reject_non_connector_type(input.get("type"))
        self._reject_caller_sub_type_version(input)
        invalid = sorted(field for field in IMMUTABLE_PATCH_FIELDS if input.get(field) is not None)
        if invalid:
            raise validation_error("Immutable fields cannot be updated", {"fields": invalid})

    def _ensure_stored_dependencies_empty(self, dependencies: Any) -> None:
        if not isinstance(dependencies, list) or dependencies:
            raise validation_error("dependencies must be [] for connectors")

    def _registry_id_from_input_or_query(self, input: dict[str, Any], query: dict[str, Any]) -> str:
        return self._required_string(input.get("registry_id") or query.get("registry_id"), "registry_id is required")

    def _parse_statuses(self, value: Any) -> list[str] | None:
        if value is None:
            return None
        if not isinstance(value, str) or not value.strip():
            raise validation_error("status must be a comma-separated list")
        statuses = [status.strip() for status in value.split(",") if status.strip()]
        unsupported = [status for status in statuses if status not in ALLOWED_STATUSES]
        if unsupported:
            raise validation_error("Unsupported connector status", {"statuses": unsupported})
        return statuses

    def _read_connector_publish_handler(self, sub_type: str) -> str | None:
        entry = self.catalog.get_connector_entry(sub_type)
        if not entry:
            raise validation_error(f"Unknown connector sub_type: {sub_type}")
        provider = self.settings.active_provider.lower()
        provider_key = "azure" if provider.startswith("azure") else "gcp" if provider.startswith("gcp") else "aws"
        publish_handler = entry.get("publish_handler") or {}
        return publish_handler.get(provider_key)

    def _generate_connector_id(self, sub_type: str) -> str:
        prefix = "_".join(
            part
            for part in "".join(char if char.isalnum() else "_" for char in sub_type.lower()).split("_")
            if part
        )
        suffix = "".join(secrets.choice(string.hexdigits.lower()[:16]) for _ in range(4))
        return f"{prefix}_{suffix}"

    def _required_string(self, value: Any, message: str) -> str:
        if not isinstance(value, str) or not value.strip():
            raise validation_error(message)
        return value.strip()

    def _optional_string(self, value: Any) -> str | None:
        return value.strip() if isinstance(value, str) and value.strip() else None

    def _nullable_string(self, value: Any) -> str | None:
        if value is None:
            return None
        return self._required_string(value, "description must be a string")

    def _required_object(self, value: Any, message: str) -> dict[str, Any]:
        if not isinstance(value, dict):
            raise validation_error(message)
        return value

    def _required_version(self, value: Any) -> int:
        version = int(value) if isinstance(value, int | str) and str(value).isdigit() else 0
        if version < 1:
            raise validation_error("version must be a positive integer")
        return version

    def _mutation_response(self, item: Item) -> dict[str, Any]:
        return {
            "id": item.id,
            "version": item.version,
            "registry_id": item.registry_id,
            "status": item.status,
            "sub_type": item.sub_type,
            "sub_type_version": item.sub_type_version,
        }


def _is_unique_violation(exc: Exception) -> bool:
    return getattr(exc, "sqlstate", None) == "23505" or getattr(exc, "code", None) == "23505"
