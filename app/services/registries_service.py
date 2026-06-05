from __future__ import annotations

from typing import Any

from app.config.settings import Settings
from app.middleware.error_handler import conflict_error, not_found_error, validation_error
from app.models.domain import Registry
from app.repositories.registries_repository import RegistriesRepository


class RegistriesService:
    def __init__(self, repository: RegistriesRepository, settings: Settings) -> None:
        self.repository = repository
        self.settings = settings

    async def create(self, input: dict[str, Any]) -> Registry:
        id = self._required_string(input.get("id"), "id is required")
        name = self._required_string(input.get("name"), "name is required")
        author = self._optional_string(input.get("author")) or self.settings.default_actor
        try:
            return await self.repository.create(id, name, author)
        except Exception as exc:
            if _is_unique_violation(exc):
                raise conflict_error(f"Registry already exists: {id}") from exc
            raise

    async def list(self) -> list[Registry]:
        return await self.repository.list_active()

    async def get(self, id: str) -> Registry:
        registry = await self.repository.find_by_id(id)
        if not registry:
            raise not_found_error(f"Registry not found: {id}")
        return registry

    async def soft_delete(self, id: str) -> Registry:
        registry = await self.repository.find_active_by_id(id)
        if not registry:
            raise not_found_error(f"Registry not found: {id}")

        active_count = await self.repository.active_connector_count(id)
        if active_count:
            raise conflict_error(
                "Registry cannot be deleted while active connector items exist",
                {"active_connectors": active_count},
            )

        deleted = await self.repository.soft_delete(id)
        if not deleted:
            raise not_found_error(f"Registry not found: {id}")
        return deleted

    def _required_string(self, value: Any, message: str) -> str:
        if not isinstance(value, str) or not value.strip():
            raise validation_error(message)
        return value.strip()

    def _optional_string(self, value: Any) -> str | None:
        return value.strip() if isinstance(value, str) and value.strip() else None


def _is_unique_violation(exc: Exception) -> bool:
    return getattr(exc, "sqlstate", None) == "23505" or getattr(exc, "code", None) == "23505"
