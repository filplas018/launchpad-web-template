"""Health check pro Docker healthcheck, `up --wait` při deployi a kontroly po nasazení."""

import asyncio

import structlog

from app.modules.health.repository import HealthRepository

# Healthcheck kontejneru nesmí viset do vypršení TCP spojení na nedostupný server
HEALTH_TIMEOUT_SECONDS = 3

logger = structlog.get_logger(__name__)


class HealthService:
    def __init__(self, repository: HealthRepository) -> None:
        self.repository = repository

    async def is_healthy(self) -> bool:
        try:
            async with asyncio.timeout(HEALTH_TIMEOUT_SECONDS):
                await self.repository.ping_database()
                await self.repository.ping_redis()
        except Exception as exc:
            # Jakékoliv selhání = nezdravý stav. Do logu jen typ chyby – zpráva může nést
            # adresu serveru nebo URL připojení.
            logger.warning("health_check_failed", error=type(exc).__name__)
            return False
        return True
