#!/bin/sh
# Nastavení GitHub repa, které „Use this template“ nepřenáší (kopíruje jen soubory). Volá ho
# `make github-settings`; potřebuje gh CLI přihlášené jako admin repa. Opakované spuštění stav srovná.
#
#   sh scripts/github-settings.sh                      (repo z git remote)
#   GH_REPO=owner/repo sh scripts/github-settings.sh   (jiné repo)
#
# - „Allow auto-merge“ – dependabot-auto-merge.yml volá gh pr merge --auto,
# - ruleset „Main rules“ pro výchozí větev: povinné joby z tests.yml, zákaz smazání a force-push.
#   Bez povinných kontrol gh pr merge --auto zmerguje PR hned, ještě před doběhnutím testů.
#   Bez výjimek ani pro admina (bypass_actors prázdné): PR bez zelených kontrol – i s [skip ci], kdy
#   kontroly vůbec nedorazí – zmergovat nejde. Když CI opravdu nemůže běžet (výpadek Actions, billing),
#   je potřeba ruleset vědomě dočasně vypnout (Settings → Rules → Main rules → Disabled) a hned zapnout.
# - environment „production“ pro secrets serveru, které smí použít jen větev main – workflow z jiné
#   větve se k SSH klíči ani PRODUCTION_ENV nedostane. Secrets a otisk serveru se do něj zadávají ručně
#   (README kap. 8).
# - Dependabot alerts a bezpečnostní aktualizace.
set -eu

cd "$(dirname "$0")/.."

RULESET_NAME="Main rules"
# GitHub Actions – kontroly se stejným názvem z jiné aplikace se nepočítají
ACTIONS_APP_ID=15368

# Názvy jobů z tests.yml (klíč name: na úrovni jobu) → povinné kontroly
checks=$(sed -n 's/^    name: \(.*\)$/\1/p' .github/workflows/tests.yml |
  awk -v app="$ACTIONS_APP_ID" '{ printf "%s{\"context\":\"%s\",\"integration_id\":%s}", (NR > 1 ? "," : ""), $0, app }')
if [ -z "$checks" ]; then
  echo "V .github/workflows/tests.yml nejsou žádné joby s name:" >&2
  exit 1
fi

ruleset=$(cat <<EOF
{
  "name": "$RULESET_NAME",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "do_not_enforce_on_create": false,
        "required_status_checks": [$checks]
      }
    }
  ]
}
EOF
)

gh api --silent -X PATCH 'repos/{owner}/{repo}' -F allow_auto_merge=true

id=$(gh api 'repos/{owner}/{repo}/rulesets' --jq ".[] | select(.name == \"$RULESET_NAME\") | .id")
if [ -n "$id" ]; then
  echo "$ruleset" | gh api --silent -X PUT "repos/{owner}/{repo}/rulesets/$id" --input -
else
  echo "$ruleset" | gh api --silent -X POST 'repos/{owner}/{repo}/rulesets' --input -
fi

gh api --silent -X PUT 'repos/{owner}/{repo}/environments/production' --input - <<'EOF'
{ "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
EOF
if ! gh api 'repos/{owner}/{repo}/environments/production/deployment-branch-policies' \
  --jq '.branch_policies[] | select(.type == "branch") | .name' | grep -qx main; then
  gh api --silent -X POST 'repos/{owner}/{repo}/environments/production/deployment-branch-policies' \
    -f name=main -f type=branch
fi

gh api --silent -X PUT 'repos/{owner}/{repo}/vulnerability-alerts'
gh api --silent -X PUT 'repos/{owner}/{repo}/automated-security-fixes'

gh api 'repos/{owner}/{repo}' --jq '"\(.full_name): allow_auto_merge=\(.allow_auto_merge)"'
gh api "repos/{owner}/{repo}/rulesets" --jq ".[] | select(.name == \"$RULESET_NAME\") | \"ruleset \(.name) (\(.enforcement))\""
gh api 'repos/{owner}/{repo}/environments/production/deployment-branch-policies' \
  --jq '"environment production: jen větev " + ([.branch_policies[].name] | join(", "))'
echo "Secrets a proměnné environment production zadejte ručně (README kap. 8)."
echo "Povinné kontroly:"
sed -n 's/^    name: /  - /p' .github/workflows/tests.yml
