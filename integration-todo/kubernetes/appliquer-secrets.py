#!/usr/bin/env python3
"""Create the cluster Secret from the local Compose configuration in memory."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
from pathlib import Path

import yaml

TODO_SOURCE = Path(os.environ.get("TODO_SOURCE", str(Path(__file__).resolve().parents[3] / "todo_microservice"))).expanduser().resolve()
DEFAULT_COMPOSE = TODO_SOURCE / "docker-compose.yml"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--compose", type=Path, default=DEFAULT_COMPOSE)
    args = parser.parse_args()
    config = json.loads(subprocess.check_output(
        ["docker", "compose", "-f", str(args.compose), "config", "--format", "json"], text=True
    ))
    services = config["services"]
    data = {
        "mysql-root-password": services["auth-mysql"]["environment"]["MYSQL_ROOT_PASSWORD"],
        "postgres-user": services["user-postgres"]["environment"]["POSTGRES_USER"],
        "postgres-password": services["user-postgres"]["environment"]["POSTGRES_PASSWORD"],
        "jwt-secret": services["auth-service"]["environment"]["JWT_SECRET"],
    }
    secret = {
        "apiVersion": "v1", "kind": "Secret",
        "metadata": {"name": "todo-runtime-secrets", "namespace": "todo-cloudnative"},
        "type": "Opaque", "stringData": data,
    }
    kubectl = os.environ.get("KUBECTL", "kubectl")
    result = subprocess.run([kubectl, "apply", "-f", "-"], input=yaml.safe_dump(secret), text=True, check=False)
    if result.returncode:
        raise SystemExit(result.returncode)


if __name__ == "__main__":
    main()
