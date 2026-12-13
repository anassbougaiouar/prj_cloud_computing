#!/usr/bin/env bash
set -euo pipefail

command -v k3d >/dev/null || { echo "Installer k3d avant de continuer." >&2; exit 1; }
command -v kubectl >/dev/null || { echo "Installer kubectl avant de continuer." >&2; exit 1; }

if k3d cluster list -o json | python3 -c 'import json,sys; raise SystemExit(0 if any(c.get("name")=="cloudnative" for c in json.load(sys.stdin)) else 1)'; then
  echo "Le cluster k3d cloudnative existe déjà."
else
  k3d cluster create cloudnative \
    --image rancher/k3s:v1.35.5-k3s1 \
    --servers 1 --agents 0 --servers-memory 8g \
    --registry-create cloudnative-registry:127.0.0.1:5001 \
    --k3s-arg '--kubelet-arg=eviction-hard=nodefs.available<2Gi,imagefs.available<1Gi@server:0' \
    --kubeconfig-switch-context=false --kubeconfig-update-default=false
fi

export KUBECONFIG="${KUBECONFIG:-/tmp/cloudnative-kubeconfig}"
umask 077
k3d kubeconfig get cloudnative > "$KUBECONFIG"
chmod 600 "$KUBECONFIG"
kubectl get nodes -o wide
