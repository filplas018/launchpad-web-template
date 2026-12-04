"""Export OpenAPI schématu bez běžícího serveru, DB a secretů.

    python -m app.openapi_export > openapi.json

Z výstupu generuje frontend typy (`openapi-typescript` → `frontend/src/generated/api.ts`).
Klíče jsou seřazené a výstup končí novým řádkem, aby `git diff --exit-code` v CI hlásil
jen skutečné změny API.
"""

import json
import sys

from app.main import create_app


def render_openapi() -> str:
    schema = create_app().openapi()
    return json.dumps(schema, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main() -> None:
    sys.stdout.write(render_openapi())


if __name__ == "__main__":
    main()
