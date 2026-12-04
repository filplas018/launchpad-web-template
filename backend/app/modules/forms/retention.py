"""Mazání starých zpráv z formulářů – stránka Ochrana osobních údajů slibuje nejdéle 3 roky.

Úklid spouští lifespan aplikace při startu a pak jednou denně. Backend běží jako jediný proces
(uvicorn bez --workers); při více procesech by se DELETE jen zopakoval. Smazané zprávy zůstávají
ještě v zálohách v R2, dokud nevyprší BACKUP_RETENTION_DAYS (30 dní).
"""

import asyncio
from collections.abc import Callable

import sentry_sdk
import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.forms.repository import ContactSubmissionRepository

RETENTION_YEARS = 3
PURGE_INTERVAL_SECONDS = 24 * 60 * 60

logger = structlog.get_logger(__name__)


async def purge_expired_submissions(sessionmaker: Callable[[], AsyncSession]) -> int:
    async with sessionmaker() as session:
        deleted = await ContactSubmissionRepository(session).delete_older_than(
            years=RETENTION_YEARS
        )
    logger.info("contact_submissions_purged", deleted=deleted)
    return deleted


async def run_purge_schedule(
    sessionmaker: Callable[[], AsyncSession], interval_seconds: float = PURGE_INTERVAL_SECONDS
) -> None:
    while True:
        try:
            await purge_expired_submissions(sessionmaker)
        except Exception:
            # Výpadek databáze úklid nezastaví natrvalo – další pokus proběhne za interval
            logger.exception("contact_submissions_purge_failed")
            sentry_sdk.capture_exception()
        await asyncio.sleep(interval_seconds)
