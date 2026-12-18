#!/usr/bin/env bash
set -euo pipefail
BASE_URL="${BASE_URL:-http://localhost:8080}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:4200}"
: "${TOKEN:?Fournissez TOKEN avec un jeton Keycloak valide}"
printf 'Santé passerelle: '; curl -fsS "$BASE_URL/actuator/health" | jq -r .status
printf 'API sans jeton (attendu 401): '; curl -s -o /dev/null -w '%{http_code}\n' "$BASE_URL/api/products"
printf 'API avec jeton: '; curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/products" | jq .
printf 'Interface (healthz): '; curl -fsS "$FRONTEND_URL/healthz"
printf 'Interface (page d’accueil): '; curl -fsS "$FRONTEND_URL/" | grep -q '<app-root>' && echo 'ok'
printf 'Passerelle via l’interface sans jeton (attendu 401): '; curl -s -o /dev/null -w '%{http_code}\n' "$FRONTEND_URL/api/products"
printf 'Passerelle via l’interface avec jeton: '; curl -fsS -H "Authorization: Bearer $TOKEN" "$FRONTEND_URL/api/products" | jq 'length'
