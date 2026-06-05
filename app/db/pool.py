from __future__ import annotations

import ssl
from typing import Any

import asyncpg

from app.config.settings import Settings


class Database:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._pool: asyncpg.Pool | None = None

    async def connect(self) -> asyncpg.Pool:
        if self._pool is None:
            self._pool = await asyncpg.create_pool(
                dsn=self.settings.resolved_database_url,
                min_size=1,
                max_size=10,
                ssl=self._ssl_context(),
            )
        return self._pool

    async def disconnect(self) -> None:
        if self._pool is not None:
            await self._pool.close()
            self._pool = None

    async def fetch(self, sql: str, *args: Any) -> list[asyncpg.Record]:
        pool = await self.connect()
        async with pool.acquire() as connection:
            return await connection.fetch(sql, *args)

    async def fetchrow(self, sql: str, *args: Any) -> asyncpg.Record | None:
        pool = await self.connect()
        async with pool.acquire() as connection:
            return await connection.fetchrow(sql, *args)

    async def execute(self, sql: str, *args: Any) -> str:
        pool = await self.connect()
        async with pool.acquire() as connection:
            return await connection.execute(sql, *args)

    def _ssl_context(self) -> ssl.SSLContext | None:
        if not self.settings.db_ssl:
            return None
        context = ssl.create_default_context()
        if not self.settings.db_ssl_reject_unauthorized:
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE
        return context
