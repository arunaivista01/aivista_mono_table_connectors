from __future__ import annotations

from typing import Protocol

from app.db.pool import Database
from app.models.domain import Registry


class RegistriesRepository(Protocol):
    async def create(self, id: str, name: str, author: str) -> Registry: ...
    async def list_active(self) -> list[Registry]: ...
    async def find_by_id(self, id: str) -> Registry | None: ...
    async def find_active_by_id(self, id: str) -> Registry | None: ...
    async def soft_delete(self, id: str) -> Registry | None: ...
    async def active_connector_count(self, registry_id: str) -> int: ...


class PostgresRegistriesRepository:
    def __init__(self, database: Database) -> None:
        self.database = database

    async def create(self, id: str, name: str, author: str) -> Registry:
        row = await self.database.fetchrow(
            """
            INSERT INTO registries (id, name, author, status)
            VALUES ($1, $2, $3, 'ACTIVE')
            RETURNING id, name, author, status
            """,
            id,
            name,
            author,
        )
        return _registry(row)

    async def list_active(self) -> list[Registry]:
        rows = await self.database.fetch(
            """
            SELECT id, name, author, status
            FROM registries
            WHERE status = 'ACTIVE'
            ORDER BY id
            """
        )
        return [_registry(row) for row in rows]

    async def find_by_id(self, id: str) -> Registry | None:
        row = await self.database.fetchrow(
            """
            SELECT id, name, author, status
            FROM registries
            WHERE id = $1
            """,
            id,
        )
        return _registry(row) if row else None

    async def find_active_by_id(self, id: str) -> Registry | None:
        row = await self.database.fetchrow(
            """
            SELECT id, name, author, status
            FROM registries
            WHERE id = $1 AND status = 'ACTIVE'
            """,
            id,
        )
        return _registry(row) if row else None

    async def soft_delete(self, id: str) -> Registry | None:
        row = await self.database.fetchrow(
            """
            UPDATE registries
            SET status = 'DELETED'
            WHERE id = $1 AND status = 'ACTIVE'
            RETURNING id, name, author, status
            """,
            id,
        )
        return _registry(row) if row else None

    async def active_connector_count(self, registry_id: str) -> int:
        row = await self.database.fetchrow(
            """
            SELECT COUNT(*) AS count
            FROM items
            WHERE registry_id = $1
              AND type = 'connector'
              AND status <> 'DELETED'
            """,
            registry_id,
        )
        return int(row["count"])


def _registry(row: object) -> Registry:
    return Registry(id=row["id"], name=row["name"], author=row["author"], status=row["status"])
