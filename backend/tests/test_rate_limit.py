import hashlib
import hmac

from httpx import AsyncClient
from redis.asyncio import Redis
from starlette.requests import Request

from app.core.rate_limit import RATE_LIMIT_DETAIL, RateLimiter, client_ip
from app.modules.forms.router import CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_SECONDS
from tests.support import CLIENT_IP, RATE_LIMIT_SECRET

FORM = {"name": "Jan", "email": "jan@example.cz", "message": "Dotaz"}


def make_limiter(redis: Redis, limit: int = 2) -> RateLimiter:
    return RateLimiter(redis, RATE_LIMIT_SECRET, scope="test", limit=limit, window_seconds=60)


async def test_contact_form_allows_five_requests_per_minute(client: AsyncClient) -> None:
    assert (CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_SECONDS) == (5, 60)
    for _ in range(5):
        response = await client.post("/api/forms/contact", json=FORM)
        assert response.status_code == 200

    blocked = await client.post("/api/forms/contact", json=FORM)

    assert blocked.status_code == 429
    assert blocked.json() == {"detail": RATE_LIMIT_DETAIL}
    assert 1 <= int(blocked.headers["Retry-After"]) <= 60


async def test_redis_key_is_hmac_of_ip_with_window_ttl(client: AsyncClient, redis: Redis) -> None:
    await client.post("/api/forms/contact", json=FORM)

    expected_digest = hmac.new(
        RATE_LIMIT_SECRET.encode(), CLIENT_IP.encode(), hashlib.sha256
    ).hexdigest()
    keys = await redis.keys("*")
    assert keys == [f"ratelimit:contact:{expected_digest}"]
    assert CLIENT_IP not in keys[0]
    assert 0 < await redis.ttl(keys[0]) <= 60


async def test_limit_is_counted_per_ip(redis: Redis) -> None:
    limiter = make_limiter(redis, limit=1)

    assert await limiter.hit("198.51.100.1") is None
    assert await limiter.hit("198.51.100.2") is None
    assert await limiter.hit("198.51.100.1") is not None


async def test_hits_over_limit_do_not_extend_window(redis: Redis) -> None:
    limiter = make_limiter(redis, limit=1)
    await limiter.hit(CLIENT_IP)
    key = limiter.key_for(CLIENT_IP)
    # Simulace okna, které už z velké části uplynulo
    await redis.expire(key, 5)

    retry_after = await limiter.hit(CLIENT_IP)

    assert retry_after is not None
    assert retry_after <= 5
    assert await redis.ttl(key) <= 5


async def test_key_depends_on_secret(redis: Redis) -> None:
    other = RateLimiter(redis, "x" * 40, scope="test", limit=1, window_seconds=60)

    assert make_limiter(redis).key_for(CLIENT_IP) != other.key_for(CLIENT_IP)


def test_client_ip_uses_connection_address() -> None:
    request = Request({"type": "http", "client": (CLIENT_IP, 1234)})

    assert client_ip(request) == CLIENT_IP


def test_client_ip_without_connection_info() -> None:
    assert client_ip(Request({"type": "http", "client": None})) == "unknown"
