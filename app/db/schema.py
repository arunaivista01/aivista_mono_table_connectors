from __future__ import annotations

from pathlib import Path

from app.db.pool import Database
from app.middleware.error_handler import validation_error


async def apply_migration(database: Database, migration_path: Path) -> None:
    if not migration_path.exists():
        raise validation_error("Migration file does not exist", {"path": str(migration_path)})
    await database.execute(migration_path.read_text(encoding="utf-8"))
