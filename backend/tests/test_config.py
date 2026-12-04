import pytest
from pydantic import ValidationError

from tests.support import make_settings


def test_smtp_backend_requires_host() -> None:
    with pytest.raises(ValidationError, match="SMTP_HOST"):
        make_settings(email_backend="smtp", smtp_host="")


def test_brevo_backend_requires_api_key() -> None:
    with pytest.raises(ValidationError, match="BREVO_API_KEY"):
        make_settings(email_backend="brevo")


def test_rate_limit_secret_must_be_long() -> None:
    with pytest.raises(ValidationError, match="rate_limit_secret"):
        make_settings(rate_limit_secret="short")


def test_directus_read_token_must_be_long() -> None:
    with pytest.raises(ValidationError, match="directus_read_token"):
        make_settings(directus_read_token="short")
