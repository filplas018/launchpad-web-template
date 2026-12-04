from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.core.dependencies import RedisDep, SessionDep
from app.modules.health.repository import HealthRepository
from app.modules.health.schemas import HealthResponse
from app.modules.health.service import HealthService

router = APIRouter(tags=["health"])


def get_health_service(session: SessionDep, redis: RedisDep) -> HealthService:
    return HealthService(HealthRepository(session, redis))


@router.get(
    "/health",
    name="health",
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": HealthResponse}},
)
async def health(
    response: Response, service: Annotated[HealthService, Depends(get_health_service)]
) -> HealthResponse:
    if await service.is_healthy():
        return HealthResponse(status="ok")
    response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(status="error")
