from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.dependencies import EmailSenderDep, HttpClientDep, SessionDep, SettingsDep
from app.core.rate_limit import rate_limit
from app.modules.forms.recipients import RecipientResolver
from app.modules.forms.repository import ContactSubmissionRepository
from app.modules.forms.schemas import ContactForm, ErrorResponse, StatusResponse
from app.modules.forms.service import ContactService, VerificationFailed
from app.modules.forms.turnstile import TurnstileUnavailable, TurnstileVerifier

# 5 odeslání za minutu z jedné IP (README kap. 1)
CONTACT_RATE_LIMIT = 5
CONTACT_RATE_WINDOW_SECONDS = 60

VERIFICATION_FAILED_DETAIL = "Ověření, že nejste robot, se nezdařilo. Zkuste to prosím znovu."
VERIFICATION_UNAVAILABLE_DETAIL = "Ověření, že nejste robot, je dočasně nedostupné."

router = APIRouter(prefix="/forms", tags=["forms"])


def get_contact_service(
    session: SessionDep,
    email_sender: EmailSenderDep,
    http_client: HttpClientDep,
    settings: SettingsDep,
) -> ContactService:
    turnstile_secret = settings.turnstile_secret_key.get_secret_value()
    return ContactService(
        repository=ContactSubmissionRepository(session),
        email_sender=email_sender,
        recipients=RecipientResolver(
            client=http_client,
            directus_url=str(settings.directus_internal_url),
            read_token=settings.directus_read_token.get_secret_value(),
            fallback=settings.contact_email_to,
        ),
        turnstile=TurnstileVerifier(http_client, turnstile_secret) if turnstile_secret else None,
    )


@router.post(
    "/contact",
    name="submit_contact",
    dependencies=[
        Depends(rate_limit("contact", CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_SECONDS)),
    ],
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorResponse},
        status.HTTP_429_TOO_MANY_REQUESTS: {"model": ErrorResponse},
        status.HTTP_503_SERVICE_UNAVAILABLE: {"model": ErrorResponse},
    },
)
async def submit_contact(
    form: ContactForm,
    request: Request,
    service: Annotated[ContactService, Depends(get_contact_service)],
) -> StatusResponse:
    try:
        # IP klienta (Caddy → X-Forwarded-For, uvicorn --proxy-headers) zpřesní ověření Cloudflare
        await service.submit(form, remote_ip=request.client.host if request.client else None)
    except VerificationFailed as exc:
        raise HTTPException(status.HTTP_403_FORBIDDEN, VERIFICATION_FAILED_DETAIL) from exc
    except TurnstileUnavailable as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, VERIFICATION_UNAVAILABLE_DETAIL
        ) from exc
    return StatusResponse(status="ok")
