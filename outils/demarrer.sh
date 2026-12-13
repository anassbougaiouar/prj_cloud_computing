#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f .env ]]; then cp .env.example .env; echo "Fichier .env créé avec des valeurs d'exemple. Modifiez les mots de passe avant démarrage."; exit 1; fi
if grep -Eq 'change-me-locally|local-dev-only' .env; then echo "Remplacez les mots de passe de démonstration dans .env avant démarrage." >&2; exit 1; fi
docker compose config --quiet
docker compose up --build -d
docker compose ps
