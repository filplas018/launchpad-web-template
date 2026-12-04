import io
import json
import logging

import pytest
import structlog

from app.core.logging import configure_logging

PERSONAL_DATA = "jan.novak@example.cz"


@pytest.fixture
def log_stream(restore_logging: None) -> io.StringIO:
    return io.StringIO()


def log_failure() -> None:
    contact_email = PERSONAL_DATA  # lokální proměnná rámce se nesmí dostat do logu
    try:
        raise RuntimeError("selhání")
    except RuntimeError:
        structlog.get_logger("test").exception("operation_failed", length=len(contact_email))


def test_production_logs_are_json_lines(log_stream: io.StringIO) -> None:
    configure_logging("production", stream=log_stream)

    structlog.get_logger("test").info("submission_saved", submission_id=7)
    logging.getLogger("uvicorn.error").info("Application startup complete.")

    first, second = (json.loads(line) for line in log_stream.getvalue().splitlines())
    assert first["event"] == "submission_saved"
    assert first["submission_id"] == 7
    assert first["level"] == "info"
    assert first["timestamp"].endswith("Z")
    assert second["event"] == "Application startup complete."
    assert second["level"] == "info"


def test_production_tracebacks_omit_local_variables(log_stream: io.StringIO) -> None:
    configure_logging("production", stream=log_stream)

    log_failure()

    output = log_stream.getvalue()
    record = json.loads(output)
    assert record["exception"][0]["exc_type"] == "RuntimeError"
    assert PERSONAL_DATA not in output


def test_local_logs_are_colored_console(log_stream: io.StringIO) -> None:
    configure_logging("local", stream=log_stream)

    structlog.get_logger("test").info("submission_saved")
    log_failure()

    output = log_stream.getvalue()
    assert "\x1b[" in output
    assert "submission_saved" in output
    assert "RuntimeError: selhání" in output
    assert PERSONAL_DATA not in output


def test_uvicorn_access_log_with_client_ip_is_disabled(log_stream: io.StringIO) -> None:
    configure_logging("production", stream=log_stream)

    logging.getLogger("uvicorn.access").info(
        '%s - "%s %s HTTP/%s" %d', "203.0.113.7:5000", "POST", "/api/forms/contact", "1.1", 200
    )

    assert log_stream.getvalue() == ""
