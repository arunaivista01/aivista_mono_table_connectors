from __future__ import annotations

from typing import Protocol

from app.db.pool import Database
from app.models.domain import ItemEvent


class ItemEventsRepository(Protocol):
    async def create(self, event: dict[str, object]) -> ItemEvent: ...
    async def list(self, user_id: str, unread_only: bool = True) -> list[ItemEvent]: ...
    async def mark_read(self, id: str) -> ItemEvent | None: ...


class PostgresItemEventsRepository:
    def __init__(self, database: Database) -> None:
        self.database = database

    async def create(self, event: dict[str, object]) -> ItemEvent:
        row = await self.database.fetchrow(
            """
            INSERT INTO item_events (item_id, item_version, user_id, event_type, message)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id::text, item_id, item_version, user_id, event_type, message, read, created_at
            """,
            event["item_id"],
            event["item_version"],
            event["user_id"],
            event["event_type"],
            event["message"],
        )
        return _event(row)

    async def list(self, user_id: str, unread_only: bool = True) -> list[ItemEvent]:
        rows = await self.database.fetch(
            """
            SELECT id::text, item_id, item_version, user_id, event_type, message, read, created_at
            FROM item_events
            WHERE user_id = $1
              AND ($2::boolean = false OR read = false)
            ORDER BY created_at DESC
            """,
            user_id,
            unread_only,
        )
        return [_event(row) for row in rows]

    async def mark_read(self, id: str) -> ItemEvent | None:
        row = await self.database.fetchrow(
            """
            UPDATE item_events
            SET read = true
            WHERE id = $1::uuid
            RETURNING id::text, item_id, item_version, user_id, event_type, message, read, created_at
            """,
            id,
        )
        return _event(row) if row else None


def _event(row: object) -> ItemEvent:
    return ItemEvent(
        id=str(row["id"]),
        item_id=row["item_id"],
        item_version=row["item_version"],
        user_id=row["user_id"],
        event_type=row["event_type"],
        message=row["message"],
        read=row["read"],
        created_at=row["created_at"],
    )
