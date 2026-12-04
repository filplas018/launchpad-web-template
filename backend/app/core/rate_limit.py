"""Rate limiting nad Redisem (pevné okno na IP klienta).

Klíč je `ratelimit:<scope>:<HMAC-SHA256(RATE_LIMIT_SECRET, ip)>` s TTL okna – IP se nikde
neukládá v čitelné podobě (README kap. 1 a 4). Skutečnou IP klienta dodá uvicorn
s `--proxy-headers` z `X-Forwarded-For`, které nastavuje Caddy.

Nedostupný Redis rate limit neobchází: výjimka skončí jako 500 a v Sentry (fail-closed),
formulář bez ochrany proti spamu by byl horší než krátký výpadek formuláře.
"""

import hashlib
import hmac
from collections.abc import Awaitable, Callable

from fastapi import HTTPException, Request, status
from redis.asyncio import Redis

from app.core.dependencies import RedisDep, SettingsDep

RATE_LIMIT_DETAIL = "Příliš mnoho požadavků, zkuste to prosím znovu za chvíli."


class RateLimiter:
    def __init__(self, redis: Redis, secret: str, scope: str, limit: int, window_seconds: int):
        self.redis = redis
        self.secret = secret.encode()
        self.scope = scope
        self.limit = limit
        self.window_seconds = window_seconds

    def key_for(self, client_ip: str) -> str:
        digest = hmac.new(self.secret, client_ip.encode(), hashlib.sha256).hexdigest()
        return f"ratelimit:{self.scope}:{digest}"

    async def hit(self, client_ip: str) -> int | None:
        """Započítá požadavek. Vrací `None`, je-li v limitu, jinak sekundy do konce okna."""
        key = self.key_for(client_ip)
        # INCR + EXPIRE NX v jedné transakci: okno začíná prvním požadavkem a další požadavky
        # ho neprodlužují; klíč nikdy nezůstane bez TTL
        async with self.redis.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, self.window_seconds, nx=True)
            count, _ = await pipe.execute()
        if count <= self.limit:
            return None
        ttl: int = await self.redis.ttl(key)
        return max(ttl, 1)


def client_ip(request: Request) -> str:
    # Bez spojení (jen testovací klienti) se všechny požadavky počítají do jednoho koše
    return request.client.host if request.client else "unknown"


def rate_limit(
    scope: str, limit: int, window_seconds: int
) -> Callable[[Request, RedisDep, SettingsDep], Awaitable[None]]:
    """FastAPI závislost: nad `limit` požadavků za `window_seconds` z jedné IP vrátí 429."""

    async def dependency(request: Request, redis: RedisDep, settings: SettingsDep) -> None:
        limiter = RateLimiter(
            redis=redis,
            secret=settings.rate_limit_secret.get_secret_value(),
            scope=scope,
            limit=limit,
            window_seconds=window_seconds,
        )
        retry_after = await limiter.hit(client_ip(request))
        if retry_after is not None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=RATE_LIMIT_DETAIL,
                headers={"Retry-After": str(retry_after)},
            )

    return dependency
