#!/usr/bin/env python3
"""Create or update local Keycloak demo accounts from the ignored .env file."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT / ".env"
BASE = os.environ.get("KEYCLOAK_URL", "http://127.0.0.1:8180")


def read_env() -> dict[str, str]:
    values: dict[str, str] = {}
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key] = value
    return values


def request(path: str, *, method: str = "GET", data=None, token: str | None = None, form=False):
    body = None
    headers = {}
    if data is not None:
        body = urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE + path, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()


def require(status: int, accepted: tuple[int, ...], action: str, body: bytes = b"") -> None:
    if status not in accepted:
        raise RuntimeError(f"{action}: HTTP {status}: {body[:200].decode(errors='replace')}")


def main() -> None:
    if not ENV_FILE.exists():
        raise SystemExit("Créer .env depuis .env.example et définir les mots de passe locaux.")
    env = read_env()
    for key in ("KEYCLOAK_ADMIN_PASSWORD", "DEMO_USER", "DEMO_USER_PASSWORD", "ADMIN_DEMO_USER", "ADMIN_DEMO_PASSWORD"):
        if not env.get(key) or env[key].startswith("replace-") or env[key] == "change-me-locally":
            raise SystemExit(f"Configurer {key} dans .env avant la création des comptes.")
    status, body = request("/realms/master/protocol/openid-connect/token", method="POST", form=True, data={
        "client_id": "admin-cli", "grant_type": "password", "username": env.get("KEYCLOAK_ADMIN", "admin"),
        "password": env["KEYCLOAK_ADMIN_PASSWORD"],
    })
    require(status, (200,), "Authentification administrateur", body)
    admin_token = json.loads(body)["access_token"]

    def configure_client() -> None:
        required_redirect_uris = ["http://localhost:4200/*", "http://localhost:8080/*"]
        required_web_origins = ["http://localhost:4200", "http://localhost:8080"]
        status, body = request("/admin/realms/cloudnative/clients?clientId=cloudnative-cli", token=admin_token)
        require(status, (200,), "Recherche du client cloudnative-cli", body)
        client = next((item for item in json.loads(body) if item.get("clientId") == "cloudnative-cli"), None)
        if client is None:
            raise RuntimeError("Client Keycloak cloudnative-cli introuvable dans le royaume cloudnative.")
        status, body = request(f"/admin/realms/cloudnative/clients/{client['id']}", token=admin_token)
        require(status, (200,), "Lecture du client cloudnative-cli", body)
        representation = json.loads(body)
        changed = False
        for field, required in (
            ("redirectUris", required_redirect_uris),
            ("webOrigins", required_web_origins),
        ):
            current = representation.get(field) or []
            missing = [value for value in required if value not in current]
            if missing:
                representation[field] = list(current) + missing
                changed = True
        if changed:
            status, body = request(f"/admin/realms/cloudnative/clients/{client['id']}", method="PUT", token=admin_token, data=representation)
            require(status, (204,), "Configuration du client cloudnative-cli", body)
            print("Client cloudnative-cli configuré pour l’interface locale (ports 4200 et 8080).")

    def configure_user(username: str, password: str, role_name: str) -> None:
        query = urllib.parse.urlencode({"username": username})
        status, body = request(f"/admin/realms/cloudnative/users?{query}", token=admin_token)
        require(status, (200,), "Recherche utilisateur", body)
        users = json.loads(body)
        user = next((u for u in users if u.get("username") == username), None)
        if user is None:
            status, body = request("/admin/realms/cloudnative/users", method="POST", token=admin_token, data={
                "username": username, "enabled": True, "emailVerified": True,
            })
            require(status, (201, 409), "Création utilisateur", body)
            status, body = request(f"/admin/realms/cloudnative/users?{query}", token=admin_token)
            require(status, (200,), "Relecture utilisateur", body)
            user = next(u for u in json.loads(body) if u.get("username") == username)
        user_id = user["id"]
        status, body = request(f"/admin/realms/cloudnative/users/{user_id}", token=admin_token)
        require(status, (200,), "Lecture du profil utilisateur", body)
        profile = json.loads(body)
        profile.update({
            "username": username, "enabled": True, "email": f"{username}@local.invalid",
            "emailVerified": True, "firstName": "Cloud", "lastName": "Demo", "requiredActions": [],
        })
        status, body = request(f"/admin/realms/cloudnative/users/{user_id}", method="PUT", token=admin_token, data=profile)
        require(status, (204,), "Configuration du profil", body)
        status, body = request(f"/admin/realms/cloudnative/users/{user_id}/reset-password", method="PUT", token=admin_token, data={
            "type": "password", "value": password, "temporary": False,
        })
        require(status, (204,), "Définition du mot de passe", body)
        status, body = request(f"/admin/realms/cloudnative/roles/{role_name}", token=admin_token)
        require(status, (200,), f"Lecture du rôle {role_name}", body)
        role = json.loads(body)
        status, body = request(f"/admin/realms/cloudnative/users/{user_id}/role-mappings/realm", token=admin_token)
        require(status, (200,), "Lecture des rôles utilisateur", body)
        if not any(item.get("name") == role_name for item in json.loads(body)):
            status, body = request(f"/admin/realms/cloudnative/users/{user_id}/role-mappings/realm", method="POST", token=admin_token, data=[role])
            require(status, (204,), f"Attribution du rôle {role_name}", body)

    configure_client()
    configure_user(env["DEMO_USER"], env["DEMO_USER_PASSWORD"], "DEMO_USER")
    configure_user(env["ADMIN_DEMO_USER"], env["ADMIN_DEMO_PASSWORD"], "ADMIN")
    print("Comptes locaux prêts : utilisateur DEMO_USER et compte ADMIN. Aucun mot de passe affiché.")


if __name__ == "__main__":
    main()
