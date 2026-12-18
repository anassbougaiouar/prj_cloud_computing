#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export KUBECONFIG="${KUBECONFIG:-/tmp/cloudnative-kubeconfig}"

command -v kubectl >/dev/null || { echo "kubectl est requis" >&2; exit 1; }
[[ -f .env ]] || { echo "Créer .env depuis .env.example et définir les secrets locaux." >&2; exit 1; }
kubectl get nodes >/dev/null || { echo "Aucun cluster Kubernetes joignable via $KUBECONFIG." >&2; exit 1; }

secrets_dir="$(mktemp -d)"
chmod 700 "$secrets_dir"
cleanup() {
  python3 - "$secrets_dir" <<'PY'
from pathlib import Path
import sys
directory = Path(sys.argv[1])
for file in directory.iterdir():
    file.unlink(missing_ok=True)
directory.rmdir()
PY
}
trap cleanup EXIT

python3 - .env "$secrets_dir" <<'PY'
from pathlib import Path
import os, sys
source, target = Path(sys.argv[1]), Path(sys.argv[2])
values = dict(line.split('=', 1) for line in source.read_text().splitlines() if '=' in line)
required = ('POSTGRES_PASSWORD', 'KEYCLOAK_ADMIN_PASSWORD', 'GRAFANA_ADMIN_PASSWORD')
missing = [key for key in required if not values.get(key)]
if missing:
    raise SystemExit('Valeurs manquantes dans .env : ' + ', '.join(missing))
os.umask(0o077)
(target / 'keycloak-db.env').write_text('username=keycloak\npassword=' + values['POSTGRES_PASSWORD'] + '\n')
(target / 'keycloak-admin.env').write_text('password=' + values['KEYCLOAK_ADMIN_PASSWORD'] + '\n')
(target / 'grafana-admin.env').write_text('password=' + values['GRAFANA_ADMIN_PASSWORD'] + '\n')
PY

kubectl apply -f kubernetes/espace-de-noms.yaml
for item in 'keycloak-db keycloak-db.env' 'keycloak-admin keycloak-admin.env' 'grafana-admin grafana-admin.env'; do
  read -r name file <<<"$item"
  kubectl -n cloudnative create secret generic "$name" \
    --from-env-file="$secrets_dir/$file" --dry-run=client -o yaml | kubectl apply -f -
done

kubectl apply -k kubernetes/
for deployment in postgres keycloak redis catalog-service inventory-service order-service api-gateway frontend prometheus grafana; do
  kubectl -n cloudnative rollout status "deployment/$deployment" --timeout=360s
done
kubectl -n cloudnative get deployments,pods,pvc -o wide
