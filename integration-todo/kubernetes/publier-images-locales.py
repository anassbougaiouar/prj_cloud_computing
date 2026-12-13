#!/usr/bin/env python3
"""Push prebuilt local Todo and base images into the private k3d registry."""
from __future__ import annotations

import os
import subprocess

SOURCES = [
    "busybox:1.36.1",
    "mysql:8.0",
    "postgres:16",
    "todo_microservice-auth-service:latest",
    "todo_microservice-todo-service:latest",
    "todo_microservice-user-service:latest",
    "todo_microservice-category-service:latest",
    "todo_microservice-comment-service:latest",
    "todo_microservice-statistics-service:latest",
    "todo_microservice-notification-service:latest",
    "todo_microservice-nginx-gateway:latest",
    "todo_microservice-frontend:latest",
]
REGISTRY = os.environ.get("TODO_K8S_PUSH_REGISTRY", "127.0.0.1:5001/")


def main() -> None:
    for source in SOURCES:
        target = REGISTRY + source
        print(f"Publication {source}", flush=True)
        subprocess.run(["docker", "image", "tag", source, target], check=True)
        subprocess.run(["docker", "image", "push", target], check=True)


if __name__ == "__main__":
    main()
