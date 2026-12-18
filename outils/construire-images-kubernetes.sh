#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

command -v docker >/dev/null || { echo "Docker est requis" >&2; exit 1; }
curl -fsS http://127.0.0.1:5001/v2/ >/dev/null || {
  echo "Registre k3d absent sur 127.0.0.1:5001. Créez d'abord le cluster avec outils/creer-cluster-k3d.sh." >&2
  exit 1
}

while read -r image_name module_dir; do
  docker build -f "services/$module_dir/Dockerfile" -t "cloudnative/$image_name:local" .
done <<'SERVICES'
catalog-service service-catalogue
inventory-service service-stocks
order-service service-commandes
api-gateway api-gateway
SERVICES

docker build -f frontend/Dockerfile -t cloudnative/frontend:local frontend

images=(
  "cloudnative/catalog-service:local"
  "cloudnative/inventory-service:local"
  "cloudnative/order-service:local"
  "cloudnative/api-gateway:local"
  "cloudnative/frontend:local"
  "postgres:17.12-alpine"
  "quay.io/keycloak/keycloak:26.6.0"
  "redis:7.4.12-alpine"
  "prom/prometheus:v3.16.0"
  "grafana/grafana:13.3.1"
)

for image in "${images[@]}"; do
  docker image inspect "$image" >/dev/null 2>&1 || docker pull "$image"
  if [[ "$image" == cloudnative/* ]]; then
    target="127.0.0.1:5001/$image"
  else
    target="127.0.0.1:5001/${image#*/}"
  fi
  docker tag "$image" "$target"
  docker push "$target"
done

echo "Images applicatives et d'infrastructure publiées dans le registre local k3d."
