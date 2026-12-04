# Backend (FastAPI). Targety:
#   dev  – všechny skupiny závislostí (ruff, mypy, pytest), uvicorn --reload; zdrojáky se
#          lokálně bind-mountují do /app (docker-compose.override.yml), testy běží v něm
#   prod – poslední stage (build bez --target), jen produkční závislosti, non-root
# Virtualenv leží v /opt/venv, ne v /app – bind mount zdrojáků by ho jinak překryl.

ARG PYTHON_IMAGE=python:3.13-slim

# --- Společný základ: Python, uv, cesty ---
FROM ${PYTHON_IMAGE} AS base

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    PATH="/opt/venv/bin:$PATH"

# Neprivilegovaný uživatel pro dev i prod (pevné UID kvůli oprávněním volumes)
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home --home-dir /nonexistent app

WORKDIR /app

# --- Závislosti: jen z lockfile, bez zdrojáků (vrstva se znovu nestaví při změně kódu) ---
FROM base AS deps-builder
COPY --from=ghcr.io/astral-sh/uv:0.13.8 /uv /bin/uv
COPY pyproject.toml uv.lock .python-version ./

FROM deps-builder AS dev-deps
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --all-groups --no-install-project

FROM deps-builder AS prod-deps
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --no-install-project

# --- Vývoj a testy (docker-compose.override.yml, docker-compose.test.yml) ---
FROM base AS dev
COPY --from=dev-deps /opt/venv /opt/venv
COPY . .
# Kontejner nesmí zapisovat mimo /tmp (bind-mountované /app patří uživateli hostitele):
# cache nástrojů a data coverage jdou do /tmp
ENV COVERAGE_FILE=/tmp/.coverage \
    MYPY_CACHE_DIR=/tmp/.mypy_cache \
    RUFF_CACHE_DIR=/tmp/.ruff_cache \
    PYTEST_ADDOPTS="-p no:cacheprovider"
USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips=*", "--reload", "--reload-dir", "app"]

# --- Produkce (výchozí target) ---
FROM base AS prod
COPY --from=prod-deps /opt/venv /opt/venv
# Kód patří rootovi – proces aplikace ho nemůže přepsat
COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
USER app
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"]
# --proxy-headers: skutečná IP klienta z X-Forwarded-For od Caddy (rate limit). Backend je
# dosažitelný jen z Docker sítí (síť projektu s Caddy, data), proto důvěřuje všem proxy.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips=*"]
