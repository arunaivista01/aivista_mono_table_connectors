from __future__ import annotations

from typing import Any

from app.config.settings import Settings
from app.middleware.error_handler import not_found_error
from app.models.domain import ItemEvent
from app.repositories.item_events_repository import ItemEventsRepository


class ItemEventsService:
    def __init__(self, repository: ItemEventsRepository, settings: Settings) -> None:
        self.repository = repository
        self.settings = settings

    async def list(self, query: dict[str, Any]) -> list[ItemEvent]:
        sent_user_id = query.get("user_id")
        user_id = sent_user_id if isinstance(sent_user_id, str) and sent_user_id else self.settings.default_actor
        unread_only = _truthy(query.get("unread_only"), default=True)
        return await self.repository.list(user_id=user_id, unread_only=unread_only)

    async def mark_read(self, id: str) -> ItemEvent:
        event = await self.repository.mark_read(id)
        if not event:
            raise not_found_error(f"Item event not found: {id}")
        return event


def _truthy(value: Any, default: bool) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() not in {"0", "false", "no", "off"}
    return bool(value)
