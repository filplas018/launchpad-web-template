from httpx import AsyncClient
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine
from structlog.testing import capture_logs

from app.core.db import create_engine
from app.core.redis_client import create_redis
from tests.support import RecordingEmailSender, free_port, make_app, make_client


async def test_health_ok(client: AsyncClient) -> None:
    response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_health_reports_unavailable_redis(engine: AsyncEngine) -> None:
    unreachable_redis = create_redis(f"redis://127.0.0.1:{free_port()}/0")
    app = make_app(engine, unreachable_redis, RecordingEmailSender())

    with capture_logs() as logs:
        async with make_client(app) as client:
            response = await client.get("/api/health")
    await unreachable_redis.aclose()

    assert response.status_code == 503
    assert response.json() == {"status": "error"}
    failure = next(log for log in logs if log["event"] == "health_check_failed")
    assert failure["error"] == "ConnectionError"


async def test_health_reports_unavailable_database(redis: Redis) -> None:
    unreachable_db = create_engine(f"postgresql+psycopg://app:x@127.0.0.1:{free_port()}/app")
    app = make_app(unreachable_db, redis, RecordingEmailSender())

    async with make_client(app) as client:
        response = await client.get("/api/health")
    await unreachable_db.dispose()

    assert response.status_code == 503
    assert response.json() == {"status": "error"}
