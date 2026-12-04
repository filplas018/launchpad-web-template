#!/bin/sh
# Založení projektu ze šablony – jednou, hned po „Use this template“ (README kap. 8):
#
#   make init BACKEND=yes   # s backendem (FastAPI, Redis, Alembic) – formuláře ukládá a posílá backend
#   make init BACKEND=no    # bez backendu – formulář přijímá a přes Brevo posílá frontend
#
# Šablona obsahuje obě varianty. Soubory jen jedné varianty skript smaže, v ostatních odstraní bloky
# druhé varianty mezi značkami (komentář na samostatném řádku, #, // nebo --):
#
#   # >>> backend … # <<< backend          jen s backendem
#   # >>> no-backend … # <<< no-backend    jen bez backendu
#   # >>> template … # <<< template        jen repo šablony (make init, CI job šablony) – vždy pryč
#
# Nakonec smaže sám sebe. Změny zkontrolujte (git status / git diff) a commitněte.
set -eu

cd "$(dirname "$0")/.."

case "${1:-}" in
  --backend=yes) keep=backend drop=no-backend ;;
  --backend=no) keep=no-backend drop=backend ;;
  *)
    echo "Použití: sh scripts/init-project.sh --backend=yes|no" >&2
    exit 1
    ;;
esac

MARKER='^[[:space:]]*(#|//|--)[[:space:]]*(>>>|<<<)[[:space:]]+(backend|no-backend|template)[[:space:]]*$'
SELF=scripts/init-project.sh

files="$(grep -rlE --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.next "$MARKER" . | grep -v "^\./$SELF$" | sort)"
if ! printf '%s\n' "$files" | xargs grep -lE '>>>[[:space:]]+template[[:space:]]*$' > /dev/null 2>&1; then
  echo "Projekt už je založený (chybí bloky „>>> template“) – skript patří jen do čerstvé kopie šablony." >&2
  exit 1
fi

echo "==> Varianta: $keep"

if [ "$keep" = no-backend ]; then
  # Generátor typů z OpenAPI backendu už není potřeba – package.json i package-lock.json. Jako první
  # krok: když selže (Docker, síť), zůstane šablona beze změny.
  echo "==> frontend/package.json: bez types:api a openapi-typescript"
  docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/frontend:/app" -w /app -e HOME=/tmp \
    node:24.22.3-alpine sh -c \
    "npm pkg delete scripts.types:api devDependencies.openapi-typescript && npm install --package-lock-only --ignore-scripts --no-audit --no-fund > /dev/null"
fi

# Bloky: řádky v bloku $drop a template pryč, značky všech bloků pryč. Prázdný řádek za odstraněným
# blokem se zahodí, když už jeden prázdný řádek předchází (žádné zdvojené mezery).
strip() {
  awk -v drop="$drop" -v file="$1" -v marker="$MARKER" '
    function fail(message) { printf "%s:%d: %s\n", file, NR, message > "/dev/stderr"; failed = 1; exit 1 }
    $0 ~ marker {
      match($0, /(>>>|<<<)/)
      direction = substr($0, RSTART, 3)
      name = $NF
      if (direction == ">>>") {
        if (open != "") fail("vnořený blok " name " v bloku " open)
        open = name
      } else {
        if (open != name) fail("konec bloku " name " bez začátku")
        if (open == drop || open == "template") removed = 1
        open = ""
      }
      next
    }
    open == drop || open == "template" { next }
    {
      blank = ($0 ~ /^[[:space:]]*$/)
      if (removed && blank && last_blank) { removed = 0; next }
      removed = 0
      last_blank = blank
      print
    }
    END { if (!failed && open != "") { printf "%s: neuzavřený blok %s\n", file, open > "/dev/stderr"; exit 1 } }
  ' "$1" > "$1.init-tmp"
  # Zachová práva souboru (spustitelné skripty)
  cat "$1.init-tmp" > "$1"
  rm "$1.init-tmp"
}

for file in $files; do
  strip "$file"
  echo "upraven ${file#./}"
done

remove() {
  for path in "$@"; do
    if [ -e "$path" ]; then
      rm -rf "$path"
      echo "smazán $path"
    fi
  done
}

if [ "$keep" = no-backend ]; then
  remove backend docker-compose.test.yml postgres/init/02-app.sh \
    frontend/src/generated/api.ts frontend/src/features/contact-form/contract.ts
else
  remove frontend/src/app/api frontend/src/features/contact-form/server
fi

remove "$SELF"

echo
echo "Hotovo. Zkontrolujte změny (git status, git diff), upravte .env podle .env.example a commitněte."
