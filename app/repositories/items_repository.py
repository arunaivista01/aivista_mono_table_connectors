from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Protocol

from app.db.pool import Database
from app.models.domain import Item


class ItemsRepository(Protocol):
    async def create(self, record: dict[str, Any]) -> Item: ...
    async def list_connectors(self, filters: dict[str, Any]) -> list[Item]: ...
    async def list_connector_versions(self, id: str, registry_id: str) -> list[Item]: ...
    async def find_connector_by_id_version(self, id: str, version: int, registry_id: str) -> Item | None: ...
    async def find_latest_connector_by_id(self, id: str) -> Item | None: ...
    async def find_by_id_version(self, id: str, version: int) -> Item | None: ...
    async def get_max_version(self, id: str) -> int: ...
    async def update_draft_fields(self, id: str, version: int, fields: dict[str, Any]) -> Item | None: ...
    async def soft_delete(self, id: str, version: int) -> Item | None: ...
    async def set_publishing(self, id: str, version: int) -> Item | None: ...
    async def mark_published(
        self,
        id: str,
        version: int,
        published_by: str,
        runtime_ref: str | None,
    ) -> Item | None: ...
    async def mark_error(self, id: str, version: int, status_detail: str) -> Item | None: ...


class PostgresItemsRepository:
    def __init__(self, database: Database) -> None:
        self.database = database

    async def create(self, record: dict[str, Any]) -> Item:
        row = await self.database.fetchrow(
            """
            INSERT INTO items (
                id, version, name, description, type, sub_type, registry_id, sub_type_version,
                status, config, dependencies, runtime_ref, status_detail, author,
                published_by, published_at
            )
            VALUES (
                $1, $2, $3, $4, 'connector', $5, $6, $7,
                $8, $9::jsonb, $10::jsonb, $11, $12, $13,
                $14, $15
            )
            RETURNING *
            """,
            record["id"],
            record["version"],
            record["name"],
            record.get("description"),
            record["sub_type"],
            record["registry_id"],
            record["sub_type_version"],
            record["status"],
            json.dumps(record["config"]),
            json.dumps(record["dependencies"]),
            record.get("runtime_ref"),
            record.get("status_detail"),
            record["author"],
            record.get("published_by"),
            record.get("published_at"),
        )
        return _item(row)

    async def list_connectors(self, filters: dict[str, Any]) -> list[Item]:
        clauses = ["type = 'connector'", "registry_id = $1"]
        args: list[Any] = [filters["registry_id"]]

        statuses = filters.get("statuses")
        if statuses:
            args.append(statuses)
            clauses.append(f"status = ANY(${len(args)}::text[])")
        else:
            clauses.append("status <> 'DELETED'")

        if filters.get("id"):
            args.append(filters["id"])
            clauses.append(f"id = ${len(args)}")
        if filters.get("config_key"):
            args.append(filters["config_key"])
            clauses.append(f"config ? ${len(args)}")
        if filters.get("status_detail"):
            args.append(f"%{filters['status_detail']}%")
            clauses.append(f"status_detail ILIKE ${len(args)}")

        rows = await self.database.fetch(
            f"""
            SELECT *
            FROM items
            WHERE {" AND ".join(clauses)}
            ORDER BY id, version
            """,
            *args,
        )
        return [_item(row) for row in rows]

    async def list_connector_versions(self, id: str, registry_id: str) -> list[Item]:
        rows = await self.database.fetch(
            """
            SELECT *
            FROM items
            WHERE type = 'connector' AND id = $1 AND registry_id = $2
            ORDER BY version
            """,
            id,
            registry_id,
        )
        return [_item(row) for row in rows]

    async def find_connector_by_id_version(self, id: str, version: int, registry_id: str) -> Item | None:
        row = await self.database.fetchrow(
            """
            SELECT *
            FROM items
            WHERE type = 'connector' AND id = $1 AND version = $2 AND registry_id = $3
            """,
            id,
            version,
            registry_id,
        )
        return _item(row) if row else None

    async def find_latest_connector_by_id(self, id: str) -> Item | None:
        row = await self.database.fetchrow(
            """
            SELECT *
            FROM items
            WHERE type = 'connector' AND id = $1
            ORDER BY version DESC
            LIMIT 1
            """,
            id,
        )
        return _item(row) if row else None

    async def find_by_id_version(self, id: str, version: int) -> Item | None:
        row = await self.database.fetchrow(
            """
            SELECT *
            FROM items
            WHERE id = $1 AND version = $2
            """,
            id,
            version,
        )
        return _item(row) if row else None

    async def get_max_version(self, id: str) -> int:
        row = await self.database.fetchrow("SELECT COALESCE(MAX(version), 0) AS version FROM items WHERE id = $1", id)
        return int(row["version"])

    async def update_draft_fields(self, id: str, version: int, fields: dict[str, Any]) -> Item | None:
        if not fields:
            return await self.find_by_id_version(id, version)

        assignments: list[str] = []
        args: list[Any] = []
        for key, value in fields.items():
            args.append(json.dumps(value) if key in {"config", "dependencies"} else value)
            cast = "::jsonb" if key in {"config", "dependencies"} else ""
            assignments.append(f"{key} = ${len(args)}{cast}")

        args.extend([id, version])
        row = await self.database.fetchrow(
            f"""
            UPDATE items
            SET {", ".join(assignments)}, updated_at = now()
            WHERE id = ${len(args) - 1} AND version = ${len(args)}
            RETURNING *
            """,
            *args,
        )
        return _item(row) if row else None

    async def soft_delete(self, id: str, version: int) -> Item | None:
        row = await self.database.fetchrow(
            """
            UPDATE items
            SET status = 'DELETED', updated_at = now()
            WHERE id = $1 AND version = $2
            RETURNING *
            """,
            id,
            version,
        )
        return _item(row) if row else None

    async def set_publishing(self, id: str, version: int) -> Item | None:
        row = await self.database.fetchrow(
            """
            UPDATE items
            SET status = 'PUBLISHING', status_detail = NULL, updated_at = now()
            WHERE id = $1 AND version = $2
            RETURNING *
            """,
            id,
            version,
        )
        return _item(row) if row else None

    async def mark_published(self, id: str, version: int, published_by: str, runtime_ref: str | None) -> Item | None:
        row = await self.database.fetchrow(
            """
            UPDATE items
            SET status = 'PUBLISHED',
                status_detail = NULL,
                runtime_ref = $3,
                published_by = $4,
                published_at = now(),
                updated_at = now()
            WHERE id = $1 AND version = $2
            RETURNING *
            """,
            id,
            version,
            runtime_ref,
            published_by,
        )
        return _item(row) if row else None

    async def mark_error(self, id: str, version: int, status_detail: str) -> Item | None:
        row = await self.database.fetchrow(
            """
            UPDATE items
            SET status = 'ERROR', status_detail = $3, updated_at = now()
            WHERE id = $1 AND version = $2
            RETURNING *
            """,
            id,
            version,
            status_detail,
        )
        return _item(row) if row else None


def _decode_json(value: Any) -> Any:
    if isinstance(value, str):
        return json.loads(value)
    return value


def _item(row: object) -> Item:
    return Item(
        id=row["id"],
        version=row["version"],
        name=row["name"],
        description=row["description"],
        type=row["type"],
        sub_type=row["sub_type"],
        registry_id=row["registry_id"],
        sub_type_version=row["sub_type_version"],
        status=row["status"],
        config=_decode_json(row["config"]),
        dependencies=_decode_json(row["dependencies"]),
        runtime_ref=row["runtime_ref"],
        status_detail=row["status_detail"],
        author=row["author"],
        published_by=row["published_by"],
        published_at=_datetime_or_none(row["published_at"]),
        created_at=_datetime_or_none(row["created_at"]),
        updated_at=_datetime_or_none(row["updated_at"]),
    )


def _datetime_or_none(value: Any) -> datetime | None:
    return value if isinstance(value, datetime) or value is None else None
