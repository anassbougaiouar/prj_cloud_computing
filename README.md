# Plateforme de déploiement et de supervision de microservices

Projet académique d’informatique en nuage : déploiement local de microservices avec Docker Compose et Kubernetes (k3d), sécurisation des API par Keycloak/OIDC, contrôle du trafic avec Redis et supervision avec Prometheus et Grafana. Une intégration Kubernetes distincte permet également de déployer le projet Todo du groupe.

## Fonctionnalités

- Quatre services Spring Boot : API Gateway, catalogue, stocks et commandes.
- Images Docker construites depuis les Dockerfiles du dépôt.
- Validation des jetons JWT émis par Keycloak ; API métier protégées et route administrative réservée au rôle `ADMIN`.
- Limitation du débit du catalogue avec Redis et mécanisme de repli pour le service de commandes.
- Déploiement Kubernetes avec contrôles de santé, limites de ressources, secrets, volumes persistants et registre k3d local.
- Collecte des métriques applicatives par Prometheus et tableau de bord Grafana provisionné automatiquement.
- Scénarios k6 de trafic normal et de montée en charge.
- Intégration optionnelle de la pile Todo existante du groupe, sans recopier son code source dans ce dépôt.

## Architecture

```mermaid
flowchart LR
  C[Client / essai k6] --> G[API Gateway Spring Cloud]
  K[Keycloak OIDC] -. jetons JWT .-> G
  G --> R[(Redis : limites de débit)]
  G --> A[Catalogue]
  G --> I[Inventaire]
  G --> O[Commandes]
  P[Prometheus] --> G
  P --> A
  P --> I
  P --> O
  F[Grafana] --> P
```

Le mode Compose sert au démarrage et à la validation locale. Le mode Kubernetes crée un cluster k3d avec K3s et un registre privé local. La pile Todo est indépendante et utilise l’espace de noms `todo-cloudnative`. Les scénarios s’exécutent sur une machine unique ; le cluster à un nœud est destiné à l’apprentissage et ne fournit pas la haute disponibilité d’un environnement multi-nœuds.

## Prérequis

### Docker Compose

- Linux/macOS, ou Windows avec WSL 2 ; Docker Engine démarré et Docker Compose v2.
- 4 processeurs logiques, 8 Go de mémoire disponible et environ 12 Go d’espace disque libre recommandés.
- Git, `curl`, `jq`, Python 3 et OpenSSL.

### Kubernetes local

Tous les prérequis précédents, plus `kubectl`, `k3d`, 8 Go de mémoire attribuables au serveur k3d et environ 20 Go d’espace disque libre recommandés pour les deux piles. Le port hôte `5001` doit être disponible pour le registre local.

Les scripts utilisent Bash et Python 3. `outils/creer-cluster-k3d.sh` écrit le kubeconfig dans `/tmp/cloudnative-kubeconfig` par défaut. Un autre chemin peut être défini avec `KUBECONFIG=/chemin/fichier`.

## Cloner et configurer le projet

```bash
git clone https://github.com/anassbougaiouar/prj_cloud_computing.git
cd prj_cloud_computing
cp .env.example .env
```

`.env` contient les secrets utilisés par Keycloak, Grafana, PostgreSQL et les comptes de démonstration. Ce fichier est ignoré par Git. Remplacez les valeurs d’exemple par des mots de passe distincts avant de démarrer. Une valeur aléatoire peut être générée ainsi :

```bash
openssl rand -hex 24
```

Renseignez `.env` avec vos valeurs pour `KEYCLOAK_ADMIN_PASSWORD`, `GRAFANA_ADMIN_PASSWORD`, `POSTGRES_PASSWORD`, `DEMO_USER_PASSWORD` et `ADMIN_DEMO_PASSWORD`. Les noms des comptes sont également modifiables. Ne publiez pas ces secrets.

## Démarrer avec Docker Compose

Depuis la racine du dépôt :

```bash
./outils/demarrer.sh
docker compose ps
```

Le script valide la configuration et construit les quatre images applicatives. Le premier lancement télécharge aussi les images d’infrastructure et peut prendre quelques minutes. Pour suivre le démarrage :

```bash
docker compose logs -f api-gateway
```

| Composant | Adresse | Identifiants |
|---|---|---|
| API Gateway | `http://localhost:8080` | Jeton requis pour les routes métier |
| Keycloak | `http://localhost:8180` | `admin` et `KEYCLOAK_ADMIN_PASSWORD` de `.env` |
| Prometheus | `http://localhost:9090` | — |
| Grafana | `http://localhost:3000` | `admin` et `GRAFANA_ADMIN_PASSWORD` de `.env` |

### Comptes et jeton d’accès

Au premier démarrage, le realm `cloudnative` est importé par Keycloak. Créez ou actualisez les comptes applicatifs après le démarrage :

```bash
python3 outils/configurer-identites-demo.py
```

Le script configure un compte de rôle `DEMO_USER` et un compte de rôle `ADMIN`, sans afficher leurs mots de passe. Dans les commandes suivantes, remplacez les champs entre chevrons par les valeurs locales de `.env` :

```bash
TOKEN=$(curl -fsS -X POST \
  http://localhost:8180/realms/cloudnative/protocol/openid-connect/token \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'client_id=cloudnative-cli' \
  --data-urlencode 'grant_type=password' \
  --data-urlencode 'username=<DEMO_USER>' \
  --data-urlencode 'password=<DEMO_USER_PASSWORD>' | jq -r .access_token)
```

L’appel sans jeton doit être refusé ; l’appel avec jeton renvoie les données du catalogue :

```bash
curl -i http://localhost:8080/api/products
curl -fsS -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/products | jq .
```

Les routes métier sont `/api/products`, `/api/inventory` et `/api/orders`. L’état de santé de l’API Gateway est public :

```bash
curl -fsS http://localhost:8080/actuator/health | jq .
TOKEN="$TOKEN" ./outils/verification-rapide.sh
```

### Prometheus, Grafana et k6

Prometheus collecte les métriques Actuator des services. Grafana est livré avec une source Prometheus et un tableau de bord préconfigurés. Connectez-vous à `http://localhost:3000` avec le mot de passe défini dans `.env`.

Après installation de k6, lancez les scénarios depuis la racine du dépôt :

```bash
k6 run -e TOKEN="$TOKEN" tests/k6/trafic-normal.js
k6 run -e TOKEN="$TOKEN" tests/k6/charge-progressive.js
```

Le scénario de charge augmente progressivement les utilisateurs virtuels. Réduisez les durées ou le nombre d’utilisateurs sur une machine limitée.

## Démarrer sur Kubernetes

Ces commandes créent le cluster k3d, construisent les images, les publient dans le registre local puis déploient les services, Keycloak, Redis, Prometheus et Grafana.

```bash
./outils/creer-cluster-k3d.sh
./outils/construire-images-kubernetes.sh
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl get nodes -o wide
```

Configurez `.env` comme indiqué plus haut, puis déployez :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig ./outils/deployer-kubernetes.sh
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative get deployments,pods,services,pvc
```

Le script crée les secrets Kubernetes depuis `.env`, applique les manifestes Kustomize et attend que les déploiements soient disponibles. Les services ne sont pas exposés sur l’hôte par défaut. Dans des terminaux séparés, lancez les redirections de port nécessaires et laissez-les ouvertes :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/api-gateway 8080:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/keycloak 8180:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/prometheus 9090:9090
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/grafana 3000:3000
```

Les URL et commandes d’accès API sont identiques au mode Compose. Pour suivre les journaux de l’API Gateway :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative logs deploy/api-gateway --follow
```

## Intégration du projet Todo

Le code Todo reste dans son dépôt indépendant. Clonez-le à côté de ce dépôt sous le nom `todo_microservice` :

```bash
cd ..
git clone https://github.com/anassbougaiouar/todo_microservice.git
cd prj_cloud_computing
```

Si ses sources se trouvent ailleurs, indiquez leur chemin aux scripts :

```bash
export TODO_SOURCE=/chemin/vers/todo_microservice
```

### Exécution Todo avec Docker Compose

```bash
./integration-todo/demarrer.sh
./integration-todo/etat.sh
```

Le script utilise le Compose Todo avec l’overlay de ce dépôt. `BUILD_IMAGES=1 ./integration-todo/demarrer.sh` reconstruit les images. L’interface Todo est sur `http://localhost:4200`; son API Gateway est sur `http://localhost:8080`. Cette passerelle partage le port 8080 avec le laboratoire Spring : arrêtez l’autre pile avant le démarrage ou modifiez l’overlay.

### Déploiement Todo dans k3d

Créez d’abord le cluster avec les étapes précédentes. Construisez les images dans le dépôt Todo, puis publiez-les et générez les manifestes :

```bash
docker compose -f "$TODO_SOURCE/docker-compose.yml" build
python3 -m pip install --user PyYAML
python3 integration-todo/kubernetes/publier-images-locales.py
python3 integration-todo/kubernetes/generer-manifestes.py
python3 integration-todo/kubernetes/appliquer-secrets.py
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl apply -k integration-todo/kubernetes/generes/
```

Les manifestes sont générés localement dans `integration-todo/kubernetes/generes/` et ne sont pas versionnés. Les secrets Todo proviennent de la configuration Compose et sont envoyés directement à Kubernetes. Vérifiez les pods :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n todo-cloudnative get deployments,pods,services,pvc
```

Pour accéder à l’interface depuis l’hôte :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n todo-cloudnative port-forward svc/frontend 4200:80
```

## Arrêter et supprimer les environnements

Arrêter Compose en conservant les volumes :

```bash
./outils/arreter.sh
```

Supprimer les conteneurs et le réseau Compose, tout en conservant les volumes nommés :

```bash
docker compose down
```

N’ajoutez `-v` que pour effacer également les données PostgreSQL, Redis, Prometheus et Grafana. Pour arrêter Todo Compose : `./integration-todo/arreter.sh`.

Supprimer le cluster k3d et ses charges de travail :

```bash
k3d cluster delete cloudnative
```

La suppression du cluster efface ses volumes persistants. Elle ne supprime pas le kubeconfig externe `/tmp/cloudnative-kubeconfig`.

## Dépannage

- **Erreur d’accès à Docker** : vérifiez que le démon Docker est démarré et que votre utilisateur peut lancer `docker`.
- **Port déjà utilisé** : libérez le port concerné (`8080`, `8180`, `9090`, `3000`, `4200` ou `5001`) ou modifiez son mapping.
- **Keycloak ou l’API Gateway tarde à répondre** : consultez `docker compose ps` et `docker compose logs keycloak api-gateway`; la première initialisation peut prendre quelques minutes.
- **Le script refuse `.env`** : remplacez les chaînes `change-me-locally`, `local-dev-only` et `replace-with-...` par des valeurs privées.
- **Pod en `ImagePullBackOff`** : relancez `outils/construire-images-kubernetes.sh` après la création du cluster et vérifiez `curl http://127.0.0.1:5001/v2/`.
- **Kubeconfig inaccessible** : recréez-le avec `KUBECONFIG=/tmp/cloudnative-kubeconfig ./outils/creer-cluster-k3d.sh`, puis vérifiez `KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl get nodes`.
- **Todo ne démarre pas** : vérifiez `TODO_SOURCE`, les images construites et les journaux Compose ou Kubernetes.
