import os
import subprocess
import sys
from pathlib import Path

import pytest

from app.openapi_export import main

BACKEND_DIR = Path(__file__).resolve().parent.parent
COMMITTED_SCHEMA = BACKEND_DIR / "openapi.json"


def test_committed_openapi_is_up_to_date(capsys: pytest.CaptureFixture[str]) -> None:
    main()

    # Při rozdílu: `python -m app.openapi_export > openapi.json` a přegenerovat typy frontendu
    assert capsys.readouterr().out == COMMITTED_SCHEMA.read_text()


def test_export_runs_without_environment() -> None:
    # Jen PATH – žádné DATABASE_URL, REDIS_URL ani secrety (export v CI bez služeb)
    result = subprocess.run(
        [sys.executable, "-m", "app.openapi_export"],
        cwd=BACKEND_DIR,
        env={"PATH": os.environ["PATH"]},
        capture_output=True,
        text=True,
        check=True,
    )

    assert result.stdout == COMMITTED_SCHEMA.read_text()
