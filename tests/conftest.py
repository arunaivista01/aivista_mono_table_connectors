from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

import pytest

from app.config.settings import Settings
from app.main import ServiceContainer, create_app
from app.models.domain import Item, ItemEvent, Registry
from app.services.catalog_service import CatalogService
from app.services.connectors_service import ConnectorsService
from app.services.item_events_service import ItemEventsService
from app.services.registries_service import RegistriesService
from app.services.validation_service import ValidationService

SERVICE_BUS_CONFIG = {
    "namespace": "claims.servicebus.windows.net",
    "topic": "claims",
    "auth": {"type": "managed_identity"},
}


class UniqueViolation(Exception):
    code = "23505"


def make_registry(id: str = "reg_default", status: str = "ACTIVE") -> Registry:
    return Registry(id=id, name="Default Registry", author="beta_user", status=status)


def make_connector(**overrides: Any) -> Item:
    data = {
        "id": "service_bus_a3f9",
        "version": 1,
        "name": "Claims Service Bus",
        "description": "Connector",
        "type": "connector",
        "sub_type": "service-bus",
        "registry_id": "reg_default",
        "sub_type_version": 1,
        "status": "DRAFT",
        "config": SERVICE_BUS_CONFIG.copy(),
        "dependencies": [],
        "runtime_ref": None,
        "status_detail": None,
        "author": "beta_user",
        "published_by": None,
        "published_at": None,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
    }
    data.update(overrides)
    return Item(**data)


class InMemoryItemsRepository:
    def __init__(self, items: list[Item] | None = None) -> None:
        self.items = [item.model_copy(deep=True) for item in items or []]

    async def create(self, record: dict[str, Any]) -> Item:
        if any(item.id == record["id"] and item.version == record["version"] for item in self.items):
            raise UniqueViolation()
        item = Item(
            **record,
            created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
        self.items.append(item)
        return item

    async def list_connectors(self, filters: dict[str, Any]) -> list[Item]:
        rows = [
            item
            for item in self.items
            if item.type == "connector"
            and item.registry_id == filters["registry_id"]
            and (filters.get("statuses") or item.status != "DELETED")
        ]
        if filters.get("statuses"):
            rows = [item for item in rows if item.status in filters["statuses"]]
        if filters.get("id"):
            rows = [item for item in rows if item.id == filters["id"]]
        if filters.get("config_key"):
            rows = [item for item in rows if filters["config_key"] in item.config]
        if filters.get("status_detail"):
            needle = filters["status_detail"].lower()
            rows = [item for item in rows if needle in (item.status_detail or "").lower()]
        return sorted(rows, key=lambda item: (item.id, item.version))

    async def list_connector_versions(self, id: str, registry_id: str) -> list[Item]:
        return sorted(
            [
                item
                for item in self.items
                if item.id == id and item.registry_id == registry_id and item.type == "connector"
            ],
            key=lambda item: item.version,
        )

    async def find_connector_by_id_version(self, id: str, version: int, registry_id: str) -> Item | None:
        return next(
            (
                item
                for item in self.items
                if item.id == id
                and item.version == version
                and item.registry_id == registry_id
                and item.type == "connector"
            ),
            None,
        )

    async def find_latest_connector_by_id(self, id: str) -> Item | None:
        versions = [item for item in self.items if item.id == id and item.type == "connector"]
        return sorted(versions, key=lambda item: item.version, reverse=True)[0] if versions else None

    async def find_by_id_version(self, id: str, version: int) -> Item | None:
        return next((item for item in self.items if item.id == id and item.version == version), None)

    async def get_max_version(self, id: str) -> int:
        return max([item.version for item in self.items if item.id == id], default=0)

    async def update_draft_fields(self, id: str, version: int, fields: dict[str, Any]) -> Item | None:
        item = await self.find_by_id_version(id, version)
        if not item:
            return None
        updated = item.model_copy(update={**fields, "updated_at": datetime.now(UTC)}, deep=True)
        self.items[self.items.index(item)] = updated
        return updated

    async def soft_delete(self, id: str, version: int) -> Item | None:
        return await self.update_draft_fields(id, version, {"status": "DELETED"})

    async def set_publishing(self, id: str, version: int) -> Item | None:
        return await self.update_draft_fields(id, version, {"status": "PUBLISHING", "status_detail": None})

    async def mark_published(self, id: str, version: int, published_by: str, runtime_ref: str | None) -> Item | None:
        return await self.update_draft_fields(
            id,
            version,
            {
                "status": "PUBLISHED",
                "published_by": published_by,
                "published_at": datetime.now(UTC),
                "runtime_ref": runtime_ref,
                "status_detail": None,
            },
        )

    async def mark_error(self, id: str, version: int, status_detail: str) -> Item | None:
        return await self.update_draft_fields(id, version, {"status": "ERROR", "status_detail": status_detail})


class InMemoryRegistriesRepository:
    def __init__(self, registries: list[Registry] | None = None, items: InMemoryItemsRepository | None = None) -> None:
        self.registries = {registry.id: registry.model_copy(deep=True) for registry in registries or []}
        self.items = items

    async def create(self, id: str, name: str, author: str) -> Registry:
        if id in self.registries:
            raise UniqueViolation()
        registry = Registry(id=id, name=name, author=author, status="ACTIVE")
        self.registries[id] = registry
        return registry

    async def list_active(self) -> list[Registry]:
        return sorted(
            [registry for registry in self.registries.values() if registry.status == "ACTIVE"],
            key=lambda registry: registry.id,
        )

    async def find_by_id(self, id: str) -> Registry | None:
        return self.registries.get(id)

    async def find_active_by_id(self, id: str) -> Registry | None:
        registry = self.registries.get(id)
        return registry if registry and registry.status == "ACTIVE" else None

    async def soft_delete(self, id: str) -> Registry | None:
        registry = self.registries.get(id)
        if not registry or registry.status != "ACTIVE":
            return None
        deleted = registry.model_copy(update={"status": "DELETED"})
        self.registries[id] = deleted
        return deleted

    async def active_connector_count(self, registry_id: str) -> int:
        if not self.items:
            return 0
        return len([item for item in self.items.items if item.registry_id == registry_id and item.status != "DELETED"])


class InMemoryItemEventsRepository:
    def __init__(self, events: list[ItemEvent] | None = None) -> None:
        self.events = [event.model_copy(deep=True) for event in events or []]

    async def create(self, event: dict[str, Any]) -> ItemEvent:
        created = ItemEvent(
            id=str(uuid4()),
            read=False,
            created_at=datetime.now(UTC),
            **event,
        )
        self.events.append(created)
        return created

    async def list(self, user_id: str, unread_only: bool = True) -> list[ItemEvent]:
        rows = [event for event in self.events if event.user_id == user_id]
        if unread_only:
            rows = [event for event in rows if not event.read]
        return sorted(rows, key=lambda event: event.created_at or datetime.min.replace(tzinfo=UTC), reverse=True)

    async def mark_read(self, id: str) -> ItemEvent | None:
        event = next((candidate for candidate in self.events if candidate.id == id), None)
        if not event:
            return None
        updated = event.model_copy(update={"read": True})
        self.events[self.events.index(event)] = updated
        return updated


@pytest.fixture()
def settings() -> Settings:
    return Settings(default_actor="beta_user", public_base_url="http://testserver", auto_migrate=False)


@pytest.fixture()
def service_scope(settings: Settings):
    items = InMemoryItemsRepository()
    registries_repo = InMemoryRegistriesRepository([make_registry()], items)
    events_repo = InMemoryItemEventsRepository()
    catalog = CatalogService(settings)
    validation = ValidationService(catalog)
    services = ServiceContainer(
        database=None,
        catalog=catalog,
        validation=validation,
        registries=RegistriesService(registries_repo, settings),
        connectors=ConnectorsService(items, registries_repo, events_repo, validation, catalog, settings),
        item_events=ItemEventsService(events_repo, settings),
    )
    return services, items, registries_repo, events_repo


@pytest.fixture()
def test_app(settings: Settings, service_scope):
    services, *_ = service_scope
    return create_app(settings=settings, services=services)
