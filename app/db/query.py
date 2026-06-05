from __future__ import annotations

from collections.abc import Awaitable, Callable

from app.db.pool import Database


async def with_transaction[T](database: Database, callback: Callable[[object], Awaitable[T]]) -> T:
    pool = await database.connect()
    async with pool.acquire() as connection:
        async with connection.transaction():
            return await callback(connection)
