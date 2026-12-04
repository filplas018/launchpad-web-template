"""Dostupnost úložišť backendu (PostgreSQL, Redis)."""

from redis.asyncio import Redis
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


class HealthRepository:
    def __init__(self, session: AsyncSession, redis: Redis) -> None:
        self.session = session
        self.redis = redis

    async def ping_database(self) -> None:
        await self.session.execute(text("SELECT 1"))

    async def ping_redis(self) -> None:
        await self.redis.ping()
