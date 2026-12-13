#!/usr/bin/env bash
set -euo pipefail
BASE_URL="${BASE_URL:-http://localhost:8080}"
: "${TOKEN:?Fournissez TOKEN avec un jeton Keycloak valide}"
printf 'Santé passerelle: '; curl -fsS "$BASE_URL/actuator/health" | jq -r .status
printf 'API sans jeton (attendu 401): '; curl -s -o /dev/null -w '%{http_code}\n' "$BASE_URL/api/products"
printf 'API avec jeton: '; curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/products" | jq .
