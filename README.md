# Plateforme de déploiement et de supervision de microservices

Projet académique d’informatique en nuage : déploiement local de microservices avec Docker Compose et Kubernetes (k3d), sécurisation des API par Keycloak/OIDC, contrôle du trafic avec Redis et supervision avec Prometheus et Grafana. Une intégration Kubernetes distincte permet également de déployer le projet Todo du groupe.

## Fonctionnalités

- Quatre services Spring Boot : API Gateway, catalogue, stocks et commandes.
- Interface web Angular 21 servie par NGINX, avec authentification Keycloak et pages tableau de bord, produits, stocks, commandes et administration.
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
  U[Navigateur] --> W[Frontend Angular / NGINX]
  W -->|/api| G[API Gateway Spring Cloud]
  W -->|/realms| K[Keycloak OIDC]
  K -. clés et validation JWT .-> G
  C[Client REST / essai k6] --> G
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

L’interface web est servie par le même conteneur NGINX que le reverse proxy : le navigateur appelle uniquement `http://localhost:4200`, NGINX relaie `/api/` vers l’API Gateway et `/realms/` vers Keycloak. Aucune URL interne ni aucun port supplémentaire n’est donc nécessaire côté navigateur.

Le mode Compose sert au démarrage et à la validation locale. Le mode Kubernetes crée un cluster k3d avec K3s et un registre privé local. La pile Todo est indépendante et utilise l’espace de noms `todo-cloudnative`. Les scénarios s’exécutent sur une machine unique ; le cluster à un nœud est destiné à l’apprentissage et ne fournit pas la haute disponibilité d’un environnement multi-nœuds.

## Prérequis

### Docker Compose

- Linux/macOS, ou Windows avec WSL 2 ; Docker Engine démarré et Docker Compose v2.
- 4 processeurs logiques, 8 Go de mémoire disponible et environ 12 Go d’espace disque libre recommandés.
- Git, `curl`, `jq`, Python 3 et OpenSSL.
- Node.js 22 et npm uniquement pour lancer ou construire le frontend hors Docker (`cd frontend && npm ci && npm run build`).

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

Le script valide la configuration et construit les cinq images applicatives (quatre services Spring et le frontend). Le premier lancement télécharge aussi les images d’infrastructure et peut prendre quelques minutes. Pour suivre le démarrage :

```bash
docker compose logs -f api-gateway
```

| Composant | Adresse | Identifiants |
|---|---|---|
| Interface web | `http://localhost:4200` | Comptes créés avec `outils/configurer-identites-demo.py` |
| API Gateway | `http://localhost:8080` | Jeton requis pour les routes métier |
| Keycloak | `http://localhost:8180` | `admin` et `KEYCLOAK_ADMIN_PASSWORD` de `.env` |
| Prometheus | `http://localhost:9090` | — |
| Grafana | `http://localhost:3000` | `admin` et `GRAFANA_ADMIN_PASSWORD` de `.env` |

### Comptes et jeton d’accès

Au premier démarrage, le realm `cloudnative` est importé par Keycloak. Créez ou actualisez les comptes applicatifs après le démarrage :

```bash
python3 outils/configurer-identites-demo.py
```

Le script configure un compte de rôle `DEMO_USER` et un compte de rôle `ADMIN`, sans afficher leurs mots de passe, et met à jour le client public `cloudnative-cli` pour les URL locales de l’interface (ports `4200` et `8080`). Dans les commandes suivantes, remplacez les champs entre chevrons par les valeurs locales de `.env` :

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

### Interface web

Ouvrez `http://localhost:4200`, puis connectez-vous avec le compte `DEMO_USER` ou `ADMIN` défini dans `.env`. L’application Angular appelle Keycloak via `/realms/` pour obtenir un jeton, puis l’API Gateway via `/api/` avec l’en-tête `Authorization: Bearer`. Les pages accessibles sont :

- **Tableau de bord** : synthèse des produits, unités en stock, commandes et alertes de stock, dernières commandes et actions rapides ;
- **Produits** : recherche, filtrage par catégorie, consultation du catalogue et création d’un produit ;
- **Stocks** : recherche, filtrage par statut, suivi des quantités par nom de produit et alertes de stock faible ou de rupture ;
- **Commandes** : création d’une commande par sélection de produit, calcul du total et suivi des commandes ;
- **Administration** : synthèse réservée aux administrateurs, avec accès rapides aux autres sections.

L’interface utilise le flux par identifiants (`password grant`) sur HTTP local et conserve le jeton dans `sessionStorage` : ce choix convient au laboratoire local, mais une mise en production imposerait HTTPS, Authorization Code avec PKCE et une politique de jeton adaptée. Pour le développement hors conteneur, un proxy Angular relaie `/api` et `/realms` :

```bash
cd frontend
npm ci
npm start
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
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/frontend 4200:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/api-gateway 8080:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/keycloak 8180:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/prometheus 9090:9090
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward svc/grafana 3000:3000
```

Les URL et commandes d’accès API sont identiques au mode Compose : l’interface web est sur `http://localhost:4200`. Le pod `frontend` exécute NGINX sans privilèges, avec système de fichiers racine en lecture seule ; ses sondes utilisent `/healthz`. Pour suivre les journaux de l’API Gateway :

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

Le script utilise le Compose Todo avec l’overlay de ce dépôt. `BUILD_IMAGES=1 ./integration-todo/demarrer.sh` reconstruit les images. L’interface Todo est sur `http://localhost:4200` ; son API Gateway est sur `http://localhost:8080`. Cette pile partage les ports `8080` et `4200` avec le laboratoire Spring : arrêtez l’autre pile avant le démarrage ou modifiez les mappings de ports.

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
- **Interface injoignable** : vérifiez `docker compose ps frontend` puis `docker compose logs frontend api-gateway keycloak`. Le frontend attend que l’API Gateway soit sain ; en Kubernetes, vérifiez que `deployment/frontend` est disponible et que la redirection de port `4200:8080` est active.
- **Connexion refusée depuis l’interface** : vérifiez que `python3 outils/configurer-identites-demo.py` a été exécuté après le démarrage de Keycloak et que les comptes ne sont pas désactivés.
- **Erreur 500/503 après le redémarrage d’un seul service backend** : Docker peut attribuer une nouvelle adresse IP au conteneur alors que le cache DNS de l’API Gateway conserve l’ancienne ; redémarrez la passerelle avec `docker compose restart api-gateway`.
- **Keycloak ou l’API Gateway tarde à répondre** : consultez `docker compose ps` et `docker compose logs keycloak api-gateway`; la première initialisation peut prendre quelques minutes.
- **Le script refuse `.env`** : remplacez les chaînes `change-me-locally`, `local-dev-only` et `replace-with-...` par des valeurs privées.
- **Pod en `ImagePullBackOff`** : relancez `outils/construire-images-kubernetes.sh` après la création du cluster et vérifiez `curl http://127.0.0.1:5001/v2/`.
- **Kubeconfig inaccessible** : recréez-le avec `KUBECONFIG=/tmp/cloudnative-kubeconfig ./outils/creer-cluster-k3d.sh`, puis vérifiez `KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl get nodes`.
- **Todo ne démarre pas** : vérifiez `TODO_SOURCE`, les images construites et les journaux Compose ou Kubernetes.

## Procédure complète de démarrage et de recette

Cette section regroupe, dans l’ordre, les commandes à exécuter depuis la racine du dépôt pour démarrer la plateforme et rejouer les contrôles de santé, de sécurité, de résilience, de métriques Prometheus, de supervision Grafana et de charge k6. Ne versionnez jamais `.env`, les jetons d’accès ou les journaux de recette. Choisissez le mode Compose **ou** Kubernetes : les deux piles ne doivent pas être lancées simultanément sur les mêmes ports.

### 1. Préparer l’environnement local

```bash
cp .env.example .env
```

Modifiez ensuite `.env` pour remplacer toutes les valeurs d’exemple (`change-me-locally`, `replace-with-...`) par des secrets locaux distincts, générés par exemple avec `openssl rand -hex 24`. Vérifiez la configuration Compose :

```bash
docker compose config --quiet && echo "Configuration Compose valide"
```

### 2. Démarrer toute la plateforme avec Docker Compose

```bash
./outils/demarrer.sh
docker compose ps
```

Le script construit les cinq images applicatives et démarre PostgreSQL, Keycloak, Redis, les trois services métier, l’API Gateway, le frontend, Prometheus et Grafana. Attendez que Keycloak réponde, puis créez ou actualisez les comptes de démonstration et le client public local :

```bash
until curl -fsS http://localhost:8180/realms/cloudnative/.well-known/openid-configuration >/dev/null; do sleep 5; done
python3 outils/configurer-identites-demo.py
```

Accès locaux :

- interface web : `http://localhost:4200` ;
- API Gateway : `http://localhost:8080` ;
- Keycloak : `http://localhost:8180` ;
- Prometheus : `http://localhost:9090` ;
- Grafana : `http://localhost:3000` (compte `admin`, mot de passe `GRAFANA_ADMIN_PASSWORD` de `.env`).

### 3. Contrôler la santé des composants

```bash
docker compose ps
curl -fsS http://localhost:4200/healthz; echo
curl -fsS http://localhost:8080/actuator/health | jq .
curl -fsS http://localhost:8080/actuator/health/readiness | jq .
curl -fsS http://localhost:8080/actuator/health/liveness | jq .
curl -fsS http://localhost:8180/realms/cloudnative/.well-known/openid-configuration | jq '{issuer, token_endpoint, jwks_uri}'
curl -fsS http://localhost:9090/-/healthy
curl -fsS http://localhost:9090/-/ready
curl -fsS http://localhost:3000/api/health | jq .
```

Résultats attendus : les services applicatifs, PostgreSQL et Redis sont `healthy` dans `docker compose ps` ; Keycloak, Prometheus et Grafana sont `running`. Le frontend renvoie `ok`, les trois points de santé Actuator renvoient `"status":"UP"`, la découverte OIDC Keycloak expose l’émetteur `http://localhost:8180/realms/cloudnative`, Prometheus répond aux sondes de santé et de disponibilité, et Grafana renvoie `"database":"ok"`.

### 4. Recetter l’authentification, les rôles et l’API

Chargez les variables locales sans les afficher, puis définissez une fonction d’obtention de jeton :

```bash
set -a
. ./.env
set +a

jeton() {
  local utilisateur="$1" mot_de_passe="$2"
  curl -fsS -X POST \
    http://localhost:8180/realms/cloudnative/protocol/openid-connect/token \
    -H 'Content-Type: application/x-www-form-urlencoded' \
    --data-urlencode 'client_id=cloudnative-cli' \
    --data-urlencode 'grant_type=password' \
    --data-urlencode "username=$utilisateur" \
    --data-urlencode "password=$mot_de_passe" \
    | jq -r .access_token
}

TOKEN_USER=$(jeton "$DEMO_USER" "$DEMO_USER_PASSWORD")
TOKEN_ADMIN=$(jeton "$ADMIN_DEMO_USER" "$ADMIN_DEMO_PASSWORD")
```

Un jeton Keycloak expire : relancez `TOKEN_USER=$(jeton "$DEMO_USER" "$DEMO_USER_PASSWORD")` ou `TOKEN_ADMIN=$(jeton "$ADMIN_DEMO_USER" "$ADMIN_DEMO_PASSWORD")` avant un scénario long. N’imprimez jamais la valeur des jetons.

Contrôles d’accès attendus :

```bash
printf 'Sans jeton, produits (attendu 401) : '
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/api/products

printf 'DEMO_USER, produits (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_USER" http://localhost:8080/api/products

printf 'DEMO_USER, stocks (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_USER" http://localhost:8080/api/inventory

printf 'DEMO_USER, commandes (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_USER" http://localhost:8080/api/orders

printf 'DEMO_USER, administration (attendu 403) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_USER" http://localhost:8080/api/admin/demo

printf 'ADMIN, administration (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_ADMIN" http://localhost:8080/api/admin/demo

printf 'Via le frontend sans jeton (attendu 401) : '
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4200/api/products

printf 'Via le frontend avec jeton (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN_USER" http://localhost:4200/api/products
```

Le script de vérification rapide complète ces contrôles (santé, API via la passerelle et via le proxy du frontend) :

```bash
TOKEN="$TOKEN_USER" ./outils/verification-rapide.sh
```

Recette fonctionnelle dans un navigateur : ouvrez `http://localhost:4200`, connectez-vous avec `DEMO_USER` puis `ADMIN_DEMO_USER`, vérifiez le tableau de bord, créez un produit et une commande, ajustez un stock et contrôlez que la page Administration est réservée au compte `ADMIN`. Les données métier sont conservées en mémoire : redémarrer les services les réinitialise aux valeurs de démonstration.

### 5. Recetter le quota Redis et le repli des commandes

Quota du catalogue : la passerelle autorise un débit nominal de 5 requêtes par seconde avec une rafale de 10. Une rafale de 32 appels doit produire un mélange de `200` et de `429` (les compteurs exacts peuvent varier selon la cadence) :

```bash
TOKEN_USER=$(jeton "$DEMO_USER" "$DEMO_USER_PASSWORD")
for i in $(seq 1 32); do
  curl -s -o /dev/null -w '%{http_code}\n' \
    -H "Authorization: Bearer $TOKEN_USER" \
    http://localhost:8080/api/products
done | sort | uniq -c
```

Repli du service de commandes : arrêtez `order-service`, vérifiez que les appels renvoient `503` via le fallback et que le coupe-circuit s’ouvre, puis rétablissez impérativement le service :

```bash
docker compose stop order-service
for i in $(seq 1 8); do
  curl -s -o /dev/null -w '%{http_code}\n' \
    -H "Authorization: Bearer $TOKEN_USER" \
    http://localhost:8080/api/orders
done | sort | uniq -c
curl -fsS http://localhost:8080/actuator/prometheus \
  | grep 'resilience4j_circuitbreaker_state' | grep 'name="orderService"' | grep 'state="open"'
docker compose start order-service
until [ "$(docker compose ps order-service --format '{{.Health}}')" = "healthy" ]; do sleep 2; done
docker compose restart api-gateway
until curl -fsS http://localhost:8080/actuator/health/readiness >/dev/null; do sleep 2; done
printf 'Commandes après reprise (attendu 200) : '
curl -s -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer $TOKEN_USER" \
  http://localhost:8080/api/orders
```

Résultat attendu : 8 réponses `503`, la ligne du coupe-circuit `orderService` en état `open` à `1.0`, puis retour à la normale après reprise (`200` sur `/api/orders` avec un jeton valide). Le redémarrage de `api-gateway` réinitialise le coupe-circuit et le cache DNS de la passerelle ; les commandes en mémoire de `order-service` sont réinitialisées par son arrêt.

### 6. Recetter Prometheus et les métriques

Vérifiez d’abord les cibles de collecte et la disponibilité des services :

```bash
curl -fsS 'http://localhost:9090/api/v1/targets?state=active' \
  | jq -r '.data.activeTargets[] | [.labels.job, .health, .scrapeUrl] | @tsv'
```

Résultat attendu : **6 cibles** en état `up` — `collecte-prometheus` (`localhost:9090/metrics`), `api-gateway`, `service-catalogue`, `service-stocks`, `service-commandes` via `/actuator/prometheus`, et `gestion-identites` (`keycloak:9000/metrics`).

Générez un peu de trafic avec les appels API ou k6, attendez un cycle de collecte (15 s), puis contrôlez les métriques Actuator et les requêtes PromQL du tableau de bord Grafana :

```bash
curl -fsS http://localhost:8080/actuator/prometheus \
  | grep -E '^(http_server_requests_seconds_count|http_server_requests_seconds_bucket|jvm_memory_used_bytes|resilience4j_circuitbreaker_state|process_cpu_usage)' \
  | head -n 10

promql() {
  curl -fsSG http://localhost:9090/api/v1/query \
    --data-urlencode "query=$1" \
    | jq -c '{status, resultats: (.data.result | length), donnees: .data.result}'
}

promql 'up'
promql 'sum(up)'
promql 'up{job="gestion-identites"}'
promql 'sum by (application) (rate(http_server_requests_seconds_count[1m]))'
promql 'histogram_quantile(0.95, sum by (le, application) (rate(http_server_requests_seconds_bucket[5m])))'
promql 'sum by (application) (rate(http_server_requests_seconds_count{status=~"5.."}[1m]))'
promql 'sum by (application) (jvm_memory_used_bytes{area="heap"})'
promql 'sum(up{job=~"api-gateway|service-catalogue|service-stocks|service-commandes"})'
promql 'resilience4j_circuitbreaker_state{name="orderService"}'
promql 'resilience4j_circuitbreaker_calls_seconds_count{name="orderService"}'
promql 'process_cpu_usage'
```

Interprétation attendue :

- `up` renvoie 6 séries à `1` et `sum(up)` vaut `6` ;
- les débits HTTP, la latence p95, la mémoire heap et l’usage processeur apparaissent par application après du trafic ;
- les réponses `5xx` sont absentes ou nulles en fonctionnement nominal et apparaissent pendant le scénario d’indisponibilité des commandes ;
- le total des cibles des quatre services Spring vaut `4` ;
- le coupe-circuit `orderService` est `closed` à `1` en nominal ; après le scénario de panne, `state="open"` passe à `1` et le compteur `kind="failed"` augmente.

Les mêmes contrôles sont consultables dans l’interface Prometheus (`http://localhost:9090/targets` et `http://localhost:9090/graph`). La configuration de collecte est dans `infrastructure/prometheus/prometheus.yml` pour Compose et `kubernetes/configuration-prometheus.yml` pour Kubernetes.

### 7. Recetter Grafana

```bash
set -a
. ./.env
set +a

curl -fsS http://localhost:3000/api/health | jq .
curl -fsS -u "admin:$GRAFANA_ADMIN_PASSWORD" \
  http://localhost:3000/api/datasources/uid/prometheus \
  | jq '{name, uid, type, url, isDefault}'
curl -fsS -u "admin:$GRAFANA_ADMIN_PASSWORD" \
  http://localhost:3000/api/datasources/uid/prometheus/health | jq .
curl -fsS -u "admin:$GRAFANA_ADMIN_PASSWORD" \
  http://localhost:3000/api/dashboards/uid/cloudnative-overview \
  | jq '{title: .dashboard.title, folder: .meta.folderTitle, panels: (.dashboard.panels | length)}'
```

Résultats attendus : base Grafana `ok`, source `Prometheus` d’uid `prometheus` pointant vers `http://prometheus:9090` et marquée par défaut, santé de la source `OK` (« Successfully queried the Prometheus API. »), dossier `Projet de master` et tableau de bord `Supervision de l’infrastructure — Vue d’ensemble` avec **7 panneaux**.

Dans le navigateur, ouvrez `http://localhost:3000`, connectez-vous avec `admin` et `GRAFANA_ADMIN_PASSWORD`, puis ouvrez `http://localhost:3000/d/cloudnative-overview`. Vérifiez les 7 panneaux : requêtes HTTP / seconde, latence HTTP p95, réponses HTTP 5xx / seconde, mémoire JVM utilisée, cibles de collecte actives, coupe-circuit du service de commandes et utilisation du processeur par la JVM. Laissez un intervalle de collecte de 15 s après les appels API ou les scénarios k6 pour voir les courbes se remplir.

### 8. Recetter les scénarios de charge k6

`k6` doit être installé (`k6 version`). Depuis le même terminal, avec `.env` chargé et la fonction `jeton` définie plus haut, lancez chaque scénario avec un jeton frais :

```bash
TOKEN_RUN=$(jeton "$DEMO_USER" "$DEMO_USER_PASSWORD")
k6 run -e BASE_URL=http://localhost:8080 -e TOKEN="$TOKEN_RUN" tests/k6/trafic-normal.js
unset TOKEN_RUN

TOKEN_RUN=$(jeton "$DEMO_USER" "$DEMO_USER_PASSWORD")
k6 run -e BASE_URL=http://localhost:8080 -e TOKEN="$TOKEN_RUN" tests/k6/charge-progressive.js
unset TOKEN_RUN
```

Résultats attendus :

- `trafic-normal.js` : 2 utilisateurs virtuels pendant 30 s, `checks` de réponse API `200` supérieur à 95 % et p95 inférieur à 1 000 ms ;
- `charge-progressive.js` : montée progressive de 1 à 5 puis 20 utilisateurs virtuels, p95 inférieur à 2 000 ms ; les contrôles métier acceptent `200` ou `429`, car le quota Redis est attendu. Le compteur HTTP générique de k6 peut classer les `429` en non-2xx : interprétez ensemble les contrôles métier et les compteurs de statut.

Pendant ou après un scénario, observez les panneaux Grafana et les requêtes Prometheus ci-dessus. Les mesures sont locales et dépendent des ressources de la machine ; elles ne constituent ni un SLA ni un benchmark comparatif.

### 9. Variante complète avec Kubernetes (k3d)

Arrêtez d’abord Compose si ses ports sont occupés (`./outils/arreter.sh`). Depuis la racine du dépôt :

```bash
export KUBECONFIG=/tmp/cloudnative-kubeconfig
./outils/creer-cluster-k3d.sh
./outils/construire-images-kubernetes.sh
./outils/deployer-kubernetes.sh
kubectl -n cloudnative get deployments,pods,services,pvc
```

Le script de déploiement crée les secrets à partir de `.env`, applique Kustomize et attend que tous les déploiements soient disponibles. Les services ne sont pas exposés sur l’hôte : dans cinq terminaux séparés, laissez ouverts les redirections de port suivantes :

```bash
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward --address 127.0.0.1 svc/frontend 4200:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward --address 127.0.0.1 svc/api-gateway 8080:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward --address 127.0.0.1 svc/keycloak 8180:8080
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward --address 127.0.0.1 svc/prometheus 9090:9090
KUBECONFIG=/tmp/cloudnative-kubeconfig kubectl -n cloudnative port-forward --address 127.0.0.1 svc/grafana 3000:3000
```

Créez ensuite les comptes de démonstration, puis rejouez les contrôles des sections 3 à 8 avec les mêmes URL :

```bash
until curl -fsS http://localhost:8180/realms/cloudnative/.well-known/openid-configuration >/dev/null; do sleep 5; done
python3 outils/configurer-identites-demo.py

kubectl -n cloudnative get pods
curl -fsS http://localhost:4200/healthz; echo
curl -fsS http://localhost:8080/actuator/health | jq .
```

Pour le scénario de résilience Kubernetes, remplacez l’arrêt Compose par la mise à zéro puis la restauration du déploiement :

```bash
kubectl -n cloudnative scale deployment/order-service --replicas=0
for i in $(seq 1 8); do
  curl -s -o /dev/null -w '%{http_code}\n' \
    -H "Authorization: Bearer $TOKEN_USER" \
    http://localhost:8080/api/orders
done | sort | uniq -c
kubectl -n cloudnative scale deployment/order-service --replicas=1
kubectl -n cloudnative rollout status deployment/order-service --timeout=180s
sleep 12
curl -s -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer $TOKEN_USER" \
  http://localhost:8080/api/orders
```

Résultat attendu : 8 réponses `503` via le fallback, puis `200` après le retour du service et la fin de la temporisation du coupe-circuit. Les sondes Kubernetes utilisent `/actuator/health/readiness` et `/actuator/health/liveness` pour les services Spring, `/healthz` pour le frontend, `/health/ready` pour Keycloak, `/-/ready` pour Prometheus et `/api/health` pour Grafana.

### 10. Démarrer l’intégration Todo optionnelle

L’intégration Todo reste indépendante et partage les ports `4200` et `8080` : arrêtez la pile principale avant de la lancer. Avec le dépôt `todo_microservice` cloné à côté de ce projet :

```bash
./integration-todo/demarrer.sh
./integration-todo/etat.sh
# arrêt
./integration-todo/arreter.sh
```

Pour la variante Kubernetes, après création du cluster et publication des images Todo :

```bash
export KUBECONFIG=/tmp/cloudnative-kubeconfig
export TODO_SOURCE=${TODO_SOURCE:-../todo_microservice}
docker compose -f "$TODO_SOURCE/docker-compose.yml" build
python3 -m pip install --user PyYAML
python3 integration-todo/kubernetes/publier-images-locales.py
python3 integration-todo/kubernetes/generer-manifestes.py
python3 integration-todo/kubernetes/appliquer-secrets.py
kubectl apply -k integration-todo/kubernetes/generes/
kubectl -n todo-cloudnative get deployments,pods,services,pvc
kubectl -n todo-cloudnative port-forward --address 127.0.0.1 svc/frontend 4200:80
```

### 11. Arrêter ou réinitialiser proprement

```bash
./outils/arreter.sh                  # arrête Compose et conserve les volumes
# docker compose down               # supprime conteneurs et réseau, conserve les volumes
# docker compose down -v            # efface aussi les volumes de données
./integration-todo/arreter.sh        # si la pile Todo Compose est utilisée
k3d cluster stop cloudnative         # suspend le cluster Kubernetes
# k3d cluster delete cloudnative     # supprime le cluster et ses volumes persistants
```

La suppression des volumes ou du cluster efface les données persistantes (PostgreSQL, Redis, Prometheus, Grafana) : à n’utiliser que pour une remise à zéro volontaire.
