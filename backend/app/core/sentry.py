"""Sentry – hlášení nezachycených výjimek a selhání odeslání e-mailu.

Nastavení chrání osobní údaje odesílatelů formulářů (README kap. 4). `data_collection` je
nástupce `send_default_pii` (v sentry-sdk 2.7x je `send_default_pii` zastaralé); konfigurace
níže odpovídá `send_default_pii=False` a navíc vypíná sběr, který by `send_default_pii=False`
ponechal:
- bez identity uživatele (IP), cookies a hlaviček typu X-Forwarded-For / X-Real-IP,
- `http_bodies=[]` – tělo požadavku (jméno, e-mail, zpráva) se nikdy neposílá; integrace
  Starlette by ho jinak přikládala i při `send_default_pii=False`,
- `stack_frame_variables=False` – lokální proměnné rámců (např. validovaný formulář) by obsah
  formuláře poslaly ve stack trace,
- bez query parametrů URL a dat SQL dotazů.
"""

import sentry_sdk

from app.core.config import Environment

# Stejné výrazy, které sentry-sdk filtruje v hlavičkách při send_default_pii=False
_PII_HEADER_TERMS = ["forwarded", "-ip", "remote-", "via", "-user"]


def init_sentry(dsn: str, environment: Environment) -> bool:
    """Zapne Sentry, je-li nastavené DSN. Vrací, zda je Sentry aktivní."""
    if not dsn:
        return False
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_headers": {"request": {"mode": "denylist", "terms": _PII_HEADER_TERMS}},
            "http_bodies": [],
            "url_query_params": {"mode": "off"},
            "graphql": {"document": False, "variables": False},
            "gen_ai": {"inputs": False, "outputs": False},
            "database_query_data": False,
            "queues": False,
            "stack_frame_variables": False,
        },
    )
    return True
