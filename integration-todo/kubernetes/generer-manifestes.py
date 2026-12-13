#!/usr/bin/env python3
"""Generate Kubernetes resources from the supplied Todo Compose topology."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parent / "generes"
TODO_SOURCE = Path(os.environ.get("TODO_SOURCE", str(Path(__file__).resolve().parents[3] / "todo_microservice"))).expanduser().resolve()
DEFAULT_COMPOSE = TODO_SOURCE / "docker-compose.yml"
REGISTRY = os.environ.get("TODO_K8S_REGISTRY", "cloudnative-registry:5000/")
PORTS = {
    "auth-service": 8081,
    "todo-service": 8082,
    "user-service": 5000,
    "category-service": 5001,
    "comment-service": 5002,
    "statistics-service": 5003,
    "notification-service": 5004,
    "nginx-gateway": 80,
    "frontend": 80,
    "auth-mysql": 3306,
    "todo-mysql": 3306,
    "user-postgres": 5432,
    "category-postgres": 5432,
    "comment-postgres": 5432,
    "statistics-postgres": 5432,
    "notification-postgres": 5432,
}
DATABASES = {
    "auth-mysql": ("mysql", "authdb"),
    "todo-mysql": ("mysql", "tododb"),
    "user-postgres": ("postgres", "userdb"),
    "category-postgres": ("postgres", "categorydb"),
    "comment-postgres": ("postgres", "commentdb"),
    "statistics-postgres": ("postgres", "statisticsdb"),
    "notification-postgres": ("postgres", "notificationdb"),
}
IMAGES = {
    "auth-service": REGISTRY + "todo_microservice-auth-service:latest",
    "todo-service": REGISTRY + "todo_microservice-todo-service:latest",
    "user-service": REGISTRY + "todo_microservice-user-service:latest",
    "category-service": REGISTRY + "todo_microservice-category-service:latest",
    "comment-service": REGISTRY + "todo_microservice-comment-service:latest",
    "statistics-service": REGISTRY + "todo_microservice-statistics-service:latest",
    "notification-service": REGISTRY + "todo_microservice-notification-service:latest",
    "nginx-gateway": REGISTRY + "todo_microservice-nginx-gateway:latest",
    "frontend": REGISTRY + "todo_microservice-frontend:latest",
}


def secret_ref(key: str) -> dict:
    return {"valueFrom": {"secretKeyRef": {"name": "todo-runtime-secrets", "key": key}}}


def resources(name: str) -> dict:
    if name in ("auth-mysql", "todo-mysql"):
        return {"requests": {"cpu": "100m", "memory": "192Mi"}, "limits": {"cpu": "750m", "memory": "512Mi"}}
    if name in DATABASES:
        return {"requests": {"cpu": "50m", "memory": "96Mi"}, "limits": {"cpu": "400m", "memory": "320Mi"}}
    if name in ("auth-service", "todo-service"):
        return {"requests": {"cpu": "200m", "memory": "256Mi"}, "limits": {"cpu": "800m", "memory": "600Mi"}}
    if name in IMAGES and name not in ("nginx-gateway", "frontend"):
        return {"requests": {"cpu": "50m", "memory": "64Mi"}, "limits": {"cpu": "400m", "memory": "224Mi"}}
    return {"requests": {"cpu": "25m", "memory": "32Mi"}, "limits": {"cpu": "200m", "memory": "128Mi"}}


def database_objects(name: str, compose_service: dict) -> list[dict]:
    kind, db_name = DATABASES[name]
    port = PORTS[name]
    env = compose_service.get("environment", {})
    if kind == "mysql":
        env_list = [
            {"name": "MYSQL_DATABASE", "value": db_name},
            {"name": "MYSQL_ROOT_PASSWORD", **secret_ref("mysql-root-password")},
        ]
        probe = {"exec": {"command": ["sh", "-ec", "mysqladmin ping -h 127.0.0.1 -uroot -p\"$MYSQL_ROOT_PASSWORD\""]}}
    else:
        env_list = [
            {"name": "POSTGRES_DB", "value": db_name},
            {"name": "POSTGRES_USER", **secret_ref("postgres-user")},
            {"name": "POSTGRES_PASSWORD", **secret_ref("postgres-password")},
        ]
        probe = {"exec": {"command": ["sh", "-ec", f"pg_isready -U \"$POSTGRES_USER\" -d {db_name}"]}}
    labels = {"app.kubernetes.io/name": name}
    return [
        {
            "apiVersion": "v1", "kind": "Service",
            "metadata": {"name": name, "labels": labels},
            "spec": {"ports": [{"name": "db", "port": port, "targetPort": port}], "selector": labels},
        },
        {
            "apiVersion": "apps/v1", "kind": "StatefulSet",
            "metadata": {"name": name, "labels": labels},
            "spec": {
                "serviceName": name, "replicas": 1,
                "selector": {"matchLabels": labels},
                "template": {"metadata": {"labels": labels}, "spec": {
                    "containers": [{
                        "name": name, "image": REGISTRY + compose_service["image"], "imagePullPolicy": "IfNotPresent",
                        "ports": [{"name": "db", "containerPort": port}], "env": env_list,
                        "resources": resources(name),
                        "readinessProbe": {**probe, "initialDelaySeconds": 5, "periodSeconds": 5, "failureThreshold": 12},
                        "livenessProbe": {**probe, "initialDelaySeconds": 25, "periodSeconds": 10, "failureThreshold": 6},
                        "volumeMounts": [{"name": "data", "mountPath": "/var/lib/mysql" if kind == "mysql" else "/var/lib/postgresql/data"}],
                    }],
                }},
                "volumeClaimTemplates": [{"metadata": {"name": "data"}, "spec": {
                    "accessModes": ["ReadWriteOnce"], "storageClassName": "local-path",
                    "resources": {"requests": {"storage": "1Gi"}},
                }}],
            },
        },
    ]


def app_objects(name: str, compose_service: dict) -> list[dict]:
    port = PORTS[name]
    labels = {"app.kubernetes.io/name": name}
    init = []
    for dependency in sorted(compose_service.get("depends_on", {})):
        dep_port = PORTS[dependency]
        init.append({
            "name": f"wait-{dependency}", "image": REGISTRY + "busybox:1.36.1", "imagePullPolicy": "IfNotPresent",
            "command": ["sh", "-ec", f"until nc -z -w 2 {dependency} {dep_port}; do echo waiting for {dependency}; sleep 2; done"],
            "resources": {"requests": {"cpu": "5m", "memory": "8Mi"}, "limits": {"cpu": "50m", "memory": "32Mi"}},
        })
    env_list = []
    for key, value in compose_service.get("environment", {}).items():
        if key == "JWT_SECRET":
            env_list.append({"name": key, **secret_ref("jwt-secret")})
        elif key == "SPRING_DATASOURCE_PASSWORD":
            env_list.append({"name": key, **secret_ref("mysql-root-password")})
        elif key == "DATABASE_URL" and value.startswith("postgresql"):
            rest = value.split("@", 1)[1]
            env_list.extend([
                {"name": "POSTGRES_USER", **secret_ref("postgres-user")},
                {"name": "POSTGRES_PASSWORD", **secret_ref("postgres-password")},
                {"name": key, "value": f"postgresql+psycopg2://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@{rest}"},
            ])
        else:
            env_list.append({"name": key, "value": str(value)})
    container = {
        "name": name, "image": IMAGES[name], "imagePullPolicy": "IfNotPresent",
        "ports": [{"name": "http", "containerPort": port}], "resources": resources(name),
        "startupProbe": {"tcpSocket": {"port": port}, "periodSeconds": 5, "failureThreshold": 36},
        "readinessProbe": {"tcpSocket": {"port": port}, "periodSeconds": 5, "failureThreshold": 6},
        "livenessProbe": {"tcpSocket": {"port": port}, "initialDelaySeconds": 35, "periodSeconds": 10, "failureThreshold": 6},
    }
    if env_list:
        container["env"] = env_list
    if init:
        pod_spec = {"initContainers": init, "containers": [container]}
    else:
        pod_spec = {"containers": [container]}
    spec = {"replicas": 1, "selector": {"matchLabels": labels}, "template": {"metadata": {"labels": labels}, "spec": pod_spec}}
    out = [{"apiVersion": "apps/v1", "kind": "Deployment", "metadata": {"name": name, "labels": labels}, "spec": spec}]
    service_port = {"name": "http", "port": port, "targetPort": port}
    service_spec = {"ports": [service_port], "selector": labels, "type": "ClusterIP"}
    out.append({"apiVersion": "v1", "kind": "Service", "metadata": {"name": name, "labels": labels}, "spec": service_spec})
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--compose", type=Path, default=DEFAULT_COMPOSE)
    args = parser.parse_args()
    raw = subprocess.check_output(["docker", "compose", "-f", str(args.compose), "config", "--format", "json"], text=True)
    compose = json.loads(raw)
    services = compose["services"]
    docs = []
    for name in services:
        if name in DATABASES:
            docs.extend(database_objects(name, services[name]))
        elif name in IMAGES:
            docs.extend(app_objects(name, services[name]))
        else:
            raise SystemExit(f"Service sans mapping explicite: {name}")
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / "espace-de-noms.yaml").write_text(yaml.safe_dump(
        {"apiVersion": "v1", "kind": "Namespace", "metadata": {"name": "todo-cloudnative"}},
        sort_keys=False,
    ))
    (ROOT / "ressources.yaml").write_text("---\n".join(yaml.safe_dump(d, sort_keys=False, allow_unicode=True) for d in docs))
    (ROOT / "kustomization.yaml").write_text("apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nnamespace: todo-cloudnative\nresources:\n  - espace-de-noms.yaml\n  - ressources.yaml\n")
    print(f"Écrit {len(docs) + 1} objets Kubernetes pour {len(services)} services dans {ROOT}")


if __name__ == "__main__":
    main()
