"""Klient Redisu (redis.asyncio) – úložiště rate limitu."""

from redis.asyncio import Redis


def create_redis(redis_url: str) -> Redis:
    # Krátké timeouty: nedostupný Redis má rychle shodit health check i požadavek,
    # ne držet worker uvicornu do vypršení spojení
    return Redis.from_url(
        redis_url,
        decode_responses=True,
        socket_connect_timeout=2,
        socket_timeout=2,
    )
