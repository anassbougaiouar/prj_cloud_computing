#!/usr/bin/env python3
"""Start, stop, and inspect the Todo stack on this local Docker host."""
from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path


HERE = Path(__file__).resolve().parent
SOURCE = Path(os.environ.get("TODO_SOURCE", str(Path(__file__).resolve().parents[2] / "todo_microservice"))).expanduser().resolve()
COMPOSE = [
    "docker", "compose", "-f", str(SOURCE / "docker-compose.yml"),
    "-f", str(HERE / "surcouche-compose-locale.yml"),
]
BASE_SERVICES = [
    "auth-mysql", "auth-service", "todo-mysql", "user-postgres", "user-service",
    "category-postgres", "comment-postgres", "statistics-postgres", "statistics-service",
    "notification-postgres", "notification-service", "frontend", "nginx-gateway",
]
DATABASES = [
    "auth-mysql", "todo-mysql", "user-postgres", "category-postgres",
    "comment-postgres", "statistics-postgres", "notification-postgres",
]
NETWORK = os.environ.get("TODO_NETWORK", "todo_microservice_mini-todo-network")
RECOVERY = {
    "category-service": ("todo-recovery-category-service", "todo_microservice-category-service:latest"),
    "comment-service": ("todo-recovery-comment-service", "todo_microservice-comment-service:latest"),
    "todo-service": ("todo-recovery-todo-service", "todo_microservice-todo-service:latest"),
}


def run(args: list[str], *, check: bool = True, capture: bool = False) -> subprocess.CompletedProcess:
    return subprocess.run(args, cwd=SOURCE, check=check, text=True, capture_output=capture)


def recovery_status(container: str) -> str | None:
    result = run(["docker", "inspect", "--format", "{{.State.Status}}", container], check=False, capture=True)
    return result.stdout.strip() if result.returncode == 0 else None


def ensure_recovery(name: str, image: str, aliases: list[str], env: dict[str, str]) -> None:
    state = recovery_status(name)
    if state == "running":
        return
    if state:
        run(["docker", "start", name])
        return
    args = [
        "docker", "run", "-d", "--name", name, "--network", NETWORK,
        "--restart", "unless-stopped",
    ]
    for alias in aliases:
        args.extend(["--network-alias", alias])
    for key, value in env.items():
        args.extend(["-e", f"{key}={value}"])
    args.append(image)
    run(args)


def wait_databases(timeout: int = 90) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        statuses = [recovery_status(name) for name in DATABASES]
        if all(state == "running" for state in statuses):
            health = [run(["docker", "inspect", "--format", "{{.State.Health.Status}}", name], capture=True).stdout.strip() for name in DATABASES]
            if all(value == "healthy" for value in health):
                return
        time.sleep(2)
    raise SystemExit("Les 7 bases ne sont pas healthy dans le délai imparti; consulter docker compose ps/logs.")


def start() -> None:
    if os.environ.get("BUILD_IMAGES") == "1":
        run(COMPOSE + ["build"])
    run(COMPOSE + ["up", "-d", "--no-deps", *BASE_SERVICES])
    wait_databases()
    compose_config = run(COMPOSE + ["config", "--format", "json"], capture=True)
    import json
    configured_services = json.loads(compose_config.stdout)["services"]
    for service_name, (container_name, image) in RECOVERY.items():
        ensure_recovery(container_name, image, [service_name], configured_services[service_name].get("environment", {}))
    run(["docker", "restart", "nginx-gateway"])
    status()


def stop() -> None:
    run(COMPOSE + ["stop", *BASE_SERVICES], check=False)
    for name, _ in RECOVERY.values():
        if recovery_status(name) == "running":
            run(["docker", "stop", name])


def status() -> None:
    run(COMPOSE + ["ps", "--status", "running"])
    print("\nServices récupérés sur le réseau Compose existant :")
    run(["docker", "ps", "--filter", "name=todo-recovery-", "--format", "table {{.Names}}\t{{.Status}}"])


def main() -> None:
    actions = {"start": start, "stop": stop, "status": status}
    if len(sys.argv) != 2 or sys.argv[1] not in actions:
        raise SystemExit("Usage: gestion-execution.py {start|stop|status}")
    actions[sys.argv[1]]()


if __name__ == "__main__":
    main()
