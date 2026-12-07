# DealPulse

**Plateforme de Surveillance des Prix et d'Alertes E-Commerce**

DealPulse agrège les historiques de prix, calcule les tendances et met les alertes de prix en file d'attente. Le monorepo TypeScript réunit une SPA Vite/React et une API Hono/Zod avec Prisma et PostgreSQL. Les emails sont simulés par défaut en développement et envoyés via Resend en production.

---

## Fonctionnalités Principales

- **Suivi et Historique des Prix** — Consultation des évolutions de prix dans le temps avec calcul automatique de tendance (hausse/baisse en pourcentage).
- **Moteur d'Alertes Personnalisées** — Seuils de prix par produit, évaluation automatique et envoi asynchrone des notifications avec journal d'audit.
- **Pipeline d'Ingestion & Scraping** — Endpoint d'ingestion par lots (`POST /products/ingest`) et connecteur crawler (Playwright) déclenchant immédiatement la réévaluation des alertes en cas de baisse.
- **Tableau de Bord Réactif** — Interface avec recherche instantanée, mode sombre/clair, graphiques sparkline SVG accessibles et état serveur synchronisé via TanStack Query.
- **Sécurité & Résilience** — En-têtes de sécurité, quotas en mémoire, validation des entrées et de la configuration avec Zod.
- **Performance & Observabilité** — Pagination serveur (`page`/`limit`), filtrage en base de données, cache en mémoire et intercepteur de latence/journalisation HTTP.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Frontend (Vite + React 19)             │
│   Tailwind CSS v4 · TanStack Query · Lucide React       │
└────────────────────────────┬────────────────────────────┘
                             │ HTTP REST
┌────────────────────────────▼────────────────────────────┐
│                  API Backend (Hono + Zod)               │
│   Quotas · En-têtes HTTP · Validation · Journalisation  │
└─────────────┬─────────────────────────────┬─────────────┘
              │                             │
              ▼                             ▼
┌───────────────────────────┐ ┌───────────────────────────┐
│     PostgreSQL 16         │ │   Moteur de Notification  │
│  Prisma ORM (Indexes/Rel) │ │   Evaluation & Mailer     │
└───────────────────────────┘ └───────────────────────────┘
```

### Services du Monorepo

| Dossier | Rôle & Technologies |
|---|---|
| [`frontend/`](frontend) | Application web SPA (React 19, Vite, Tailwind CSS v4, TanStack Query, Vitest). |
| [`backend/`](backend) | API REST (Hono, Zod, Prisma, Jest). |
| [`crawler-service/`](crawler-service) | Service de scraping automatisé (Playwright) connecté à l'API d'ingestion. |
| [`shared/`](shared) | Types du contrat HTTP, partagés par l'API et le frontend (`@dealpulse/contracts`). |
| [`infrastructure/`](infrastructure) | Configuration Docker Compose pour PostgreSQL 16 avec healthcheck et persistance. |

---

## Installation

### Prérequis

- **Node.js** 20.19+ ou 22.12+ (avec npm)
- **PostgreSQL** 16 ou plus récent : installé sur la machine, **ou** via Docker
- **Git**

### 1. Installer les dépendances

Depuis la racine du projet (une seule commande pour tous les services) :

```bash
npm install
```

### 2. Préparer la base de données

Choisissez **une** des deux options. Elles utilisent toutes deux le port `5432` : un PostgreSQL local déjà démarré empêche le conteneur Docker d'y accéder.

**Option A : PostgreSQL installé sur la machine**

Ouvrez `psql` avec un compte administrateur. Sous Windows (adaptez le numéro de version) :

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost
```

Puis créez la base, si elle n'existe pas déjà :

```sql
CREATE DATABASE dealpulse;
```

Quittez `psql`, puis créez le rôle de l'application, sans droits d'administration (le mot de passe est demandé) :

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost -d dealpulse -f backend/scripts/create-db-role.sql
```

N'utilisez jamais le compte `postgres` dans `DATABASE_URL` : l'API le signale au démarrage et refuse de démarrer en production. `prisma migrate dev` demande en plus `ALTER ROLE dealpulse CREATEDB;`, à réserver à un poste de développement.

**Option B : Docker**

Définissez d'abord un mot de passe dans `infrastructure/.env` (modèle : `infrastructure/.env.example`), puis :

```bash
npm run db:up
```

Reportez ce mot de passe dans `DATABASE_URL` (utilisateur `user`). Ce compte est administrateur dans le conteneur : réservez cette option au développement.

### 3. Configurer les variables d'environnement

Créez `backend/.env` à partir de l'exemple (**ne l'écrasez pas s'il existe déjà**) :

```powershell
Copy-Item backend/.env.example backend/.env    # PowerShell
```

```bash
cp backend/.env.example backend/.env           # macOS, Linux, Git Bash
```

| Variable | Obligatoire | Description |
|---|---|---|
| `DATABASE_URL` | Oui | Connexion PostgreSQL. Option A : `postgresql://dealpulse:votre-mot-de-passe@localhost:5432/dealpulse?schema=public`. Option B : gardez la valeur de l'exemple en remplaçant `CHANGE_ME` par le mot de passe choisi. |
| `PORT` | Non | Port de l'API (défaut `4000`). |
| `CORS_ORIGIN` | Non | Origines autorisées, séparées par des virgules. |
| `ALLOWED_HOSTS` | En production | Noms d'hôte acceptés, sans port. Hors production locale : `localhost`, `127.0.0.1` et `[::1]`. |
| `ALERT_TOKEN_SECRET` | En production | Signe les liens de confirmation et de désabonnement (32 caractères minimum, même commande de génération que la clé admin). Sans valeur, les liens cessent de fonctionner au redémarrage. |
| `FRONTEND_URL` | En production | Adresse du frontend placée dans ces liens (défaut `http://localhost:3000`). |
| `API_EXPOSURE` | Non | `public` par défaut en production ; `internal` uniquement sur un réseau privé. |
| `ADMIN_API_KEY` / `CRAWLER_API_KEY` | API interne de production | Clés distinctes, 32 caractères minimum ; ne jamais injecter dans l'API publique. |
| `ALERT_SIGNUPS_ENABLED` | Non | Inscriptions fermées par défaut en production. N'activer qu'après validation des quotas et du parcours email. |
| `NODE_ENV` | Non | `development` (défaut), `production` ou `test`. |
| `HOST` | Non | Adresse d'écoute. Défaut : `127.0.0.1` (cette machine seulement), `0.0.0.0` en production. |
| `TRUST_PROXY` | Derrière un proxy | Nombre de proxys inverses devant l'API, pour limiter les requêtes par client réel. Ne pas définir sans proxy. |

Les caractères spéciaux d'un mot de passe doivent être encodés dans l'URL (`@` devient `%40`, `#` devient `%23`).

*(Optionnel)* Pour une API sur une autre adresse, créez `frontend/.env.local` :

```env
VITE_API_URL=http://localhost:4000
```

### Accès à l'API publique et à l'API interne

En production, l'API publique ne monte ni les routes d'ingestion ni les routes d'administration et n'accepte pas leurs clés dans sa configuration. Les liens de confirmation et de désabonnement restent utilisables quand les inscriptions sont fermées.

Déployez `API_EXPOSURE=internal` sur une adresse d'écoute explicitement privée et sans route depuis le proxy public. `CRAWLER_API_KEY` autorise la collecte, pas la lecture des alertes. `ADMIN_API_KEY` autorise les opérations sur les alertes. En développement local sans profil explicite, la clé historique reste prise en charge.

Générez une clé aléatoire (43 caractères) :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Générez une valeur différente pour chaque usage et injectez-la via le gestionnaire de secrets du déploiement. Ne placez jamais les clés dans le frontend, Git ou les logs. Pour le développement local, omettez les variables inutilisées plutôt que de les définir à vide.

Exemple d'appel :

```bash
curl -H "x-api-key: VOTRE_CLE" http://localhost:4000/alerts
```

Donnez au crawler seulement `CRAWLER_API_KEY` et l'URL interne. N'activez `TRUST_PROXY` que si le proxy est le seul chemin vers l'API et remplace les en-têtes transférés entrants. Le limiteur par processus ne remplace pas des quotas partagés.

### 4. Créer les tables et les données d'exemple

**Première installation (base vide) :**

```bash
npm run db:setup
```

> Sur une base qui contient déjà des produits ou des alertes, le seed ne fait rien. `SEED_RESET=true` les efface avant d'insérer les exemples. Le seed est interdit en production.

**Base existante :** vérifiez d'abord son état (lecture seule, aucune modification) :

```bash
npm run db:check
```

| Résultat de `db:check` | Action |
|---|---|
| Base vide | `npm run db:deploy` |
| Historique présent, migrations en attente | Sauvegarde, puis `npm run db:deploy` |
| Base à jour | Rien à faire |
| Schéma à jour sans historique (`db push`) | Exécuter dans `backend/` les commandes `prisma migrate resolve --applied …` affichées |
| Schéma différent sans historique | Sauvegarder, comparer le SQL affiché, ne déclarer appliquées que les migrations déjà présentes, puis `npm run db:deploy` |

Sauvegarde (Windows) :

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -U dealpulse -h localhost -Fc -f dealpulse.dump dealpulse
```

Évitez `prisma migrate reset` : cette commande supprime toutes les données.

---

## Démarrage

Dans deux terminaux, depuis la racine :

```bash
npm run start:backend     # API sur http://localhost:4000
```

```bash
npm run start:frontend    # Application sur http://localhost:3000
```

Vérification : `http://localhost:4000/ping` répond `pong` (l'API tourne), `http://localhost:4000/products` renvoie la liste des produits, et le tableau de bord (`http://localhost:3000/dashboard`) s'affiche sans bandeau « Showing demo data ».

Le crawler se lance manuellement avec `npm run sync --workspace=crawler-service`. Renseignez `API_URL` et `CRAWLER_API_KEY` dans l'environnement du processus (`ADMIN_API_KEY` reste pris en charge pour le développement local). L'adaptateur AliExpress nécessite aussi `ALIEXPRESS_APP_KEY` et `ALIEXPRESS_APP_SECRET` ; ni l'accès partenaire réel ni la planification ne sont validés. N'utilisez pas la collecte pour alimenter des alertes publiques avant la recette marchande.

### Production

```bash
npm run build:all
npm run db:deploy
npm run start:prod --workspace=backend    # avec NODE_ENV=production et ADMIN_API_KEY
```

Le frontend compilé se trouve dans `frontend/dist/` et se sert comme des fichiers statiques (renvoyer `index.html` pour les routes inconnues). `VITE_API_URL` est figée au moment du build.

### Sécurité

En production, l'API refuse de démarrer sans `ADMIN_API_KEY` ni liste précise `CORS_ORIGIN`. À prévoir côté hébergement :

- **HTTPS** obligatoire, via un proxy inverse (définir `TRUST_PROXY`).
- Pour le frontend, ajouter les en-têtes `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` et `Strict-Transport-Security`. Le build contient déjà une politique CSP en balise `meta`, qui ne peut pas déclarer `frame-ancestors`.
- Rôle PostgreSQL dédié, ni superutilisateur ni `CREATEDB`, avec un mot de passe fort.
- Accès réseau du crawler limité à Internet.

Protections de l'API : validation stricte des entrées, plafond global de 100 requêtes par minute et par client avec des limites supplémentaires sur les routes sensibles (5 pour la création d'alertes), 500 produits au maximum par ingestion, 20 alertes actives par adresse email, emails masqués dans les journaux.

Limite connue : sans CAPTCHA, un robot peut encore demander des confirmations pour de nombreuses adresses différentes.

### Isoler PostgreSQL du réseau

Si l'API et la base sont sur la même machine, PostgreSQL ne doit écouter que localement. Dans un PowerShell **administrateur** (adaptez la version) :

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost -c "ALTER SYSTEM SET listen_addresses = 'localhost';"
Restart-Service postgresql-x64-17
Get-NetFirewallRule -DisplayName "PostgreSQL Server" | Disable-NetFirewallRule
```

Les listes `GET /alerts` et `GET /alerts/history` sont paginées (`?page=`). L'historique des notifications est supprimé après 90 jours, les alertes non confirmées après 48 h (à chaque évaluation des alertes).

### Dépannage

| Symptôme | Cause probable |
|---|---|
| `authentification par mot de passe échouée` (`P1000`, `28P01`) | Identifiants de `DATABASE_URL` incorrects |
| `ECONNREFUSED` sur le port 5432 | PostgreSQL arrêté |
| `Cannot find module '.prisma/client'` ou types Prisma manquants | `npm run db:generate` |
| `Configuration validation failed` | Variable invalide dans `backend/.env` (nommée dans le message) |
| Bandeau « Showing demo data » (développement) ou « Failed to load products » (version compilée) | API arrêtée ou `VITE_API_URL` incorrecte |
| Erreur CORS dans le navigateur | Ajouter l'adresse du frontend à `CORS_ORIGIN` |

---

## Référence de l'API REST

### Santé

| Méthode | Endpoint | Description | Réponse |
|---|---|---|---|
| `GET` | `/ping` | Vérifie que l'API répond (ne teste pas la base de données) | `pong` |

### Produits (`/products`)

| Méthode | Endpoint | Description | Paramètres de requête |
|---|---|---|---|
| `GET` | `/products` | Liste paginée des produits avec historique de prix | `page`, `limit`, `search` (nom, SKU ou catégorie), `category` |
| `GET` | `/products/:id` | Détails d'un produit par son identifiant | - |
| `POST` | `/products/ingest` | Ingestion par lots de prix de produits | Corps JSON : `Array<{ sku, name, price, date?, merchant?, url?, priceSelector?, currency?, category? }>` |
| `POST` | `/products/:id/prices` | Enregistre un nouveau prix et vérifie les alertes | Corps JSON : `{ price: number, merchant?: string }` |

### Marchands, prix et catégories

Chaque prix appartient à une **offre** : un produit chez un marchand (`merchant`, `default` si absent), avec son URL et son sélecteur facultatifs. Le premier marchand nommé reprend l'historique de l'offre `default`. Le prix actuel est le plus bas des offres marquées en stock dont le dernier prix a été relevé dans les 30 derniers jours. S'il n'y en a aucune, `price` et, sur la fiche, `bestOfferId` valent `null` ; l'historique observé reste visible et ses dates sont en ISO UTC. Une baisse historique ne déclenche une alerte que si son prix est toujours disponible. Seul l'euro est accepté. La catégorie est fournie à l'ingestion ou déduite du SKU à la création ; le filtre `category` correspond au nom exact, sans tenir compte de la casse.

### Alertes de Prix (`/alerts`)

| Méthode | Endpoint | Description | Paramètres |
|---|---|---|---|
| `POST` | `/alerts` | Enregistre une nouvelle alerte de prix | Corps JSON : `{ email, productId, targetPrice? }` |
| `GET` | `/alerts` | Liste les alertes enregistrées | Optionnel : `?email=...` |
| `POST` | `/alerts/confirm` | Active une alerte (lien reçu par email) | Corps JSON : `{ token }` |
| `POST` | `/alerts/unsubscribe` | Supprime toutes les alertes de l'adresse | Corps JSON : `{ token }` |
| `POST` | `/alerts/check` | Déclenche l'évaluation des alertes actives | Optionnel : `{ productId?: number }` |
| `GET` | `/alerts/history` | Consulte l'historique des notifications envoyées | Optionnel : `?email=...` |

---

**Rejouer une ingestion** est sans effet pour les éléments datés : un relevé de même offre et de même date est corrigé, pas ajouté. Un élément sans `date` crée un nouveau relevé à chaque envoi. Si l'évaluation des alertes échoue après l'enregistrement des prix, la réponse reste un succès avec `alertsEvaluated: false` : relancez-la avec `POST /alerts/check`.

Les requêtes `POST` exigent `Content-Type: application/json` (envoyez `{}` pour `/alerts/check` sans paramètre). Les dates ingérées sont au format `AAAA-MM-JJ` ou ISO 8601 avec fuseau, ni futures ni antérieures à 2000. Un prix vaut au moins `0.01`.

La liste des produits renvoie au plus 60 prix par produit (365 sur la fiche d'un produit) ; la tendance porte sur les prix renvoyés.

### Déclenchement des alertes

Une alerte n'est active qu'après **confirmation** : le lien reçu expire après 48 h et une adresse reçoit au plus 3 demandes de confirmation par heure. Chaque email contient un lien de désabonnement qui supprime toutes les alertes de l'adresse. Les alias (`+suffixe`, points Gmail) partagent les mêmes quotas, et une adresse reçoit au plus un email par produit toutes les 24 h. Une alerte générale n'a pas de prix cible.

Aucune requête n'attend l'envoi : chaque email est mis en file (table `OutboxEmail`) dans la même transaction que la décision, puis expédié par l'API toutes les 5 secondes. Un échec est retenté après 1, 4, 9 puis 16 minutes ; au 5e échec l'email est abandonné ; une alerte de prix est alors notée `FAILED` dans l'historique et redevient éligible à l'évaluation suivante. La livraison est « au moins une fois » : un arrêt entre l'envoi et son enregistrement peut provoquer un doublon.

**Configurer les emails :** vérifiez votre domaine dans Resend, définissez `MAIL_TRANSPORT=resend`, `MAIL_FROM` (adresse seule sur ce domaine) et `RESEND_API_KEY` côté serveur. Configurez aussi `FRONTEND_URL` en HTTPS et un `ALERT_TOKEN_SECRET` persistant. Le démarrage en production refuse le mode simulation. En développement, la simulation n'envoie rien et affiche les liens dans la console.

L'outbox réessaie les erreurs temporaires avec la même clé et les mêmes liens, puis abandonne les messages vieux de 24 heures au plus tard. Un refus définitif n'est pas réessayé. Évitez de modifier l'expéditeur, l'URL des liens, le secret ou le modèle de message pendant qu'un envoi est en reprise. `SENT` signifie accepté par Resend en mode réel, pas reçu en boîte. En préproduction, vérifiez le parcours avec une boîte contrôlée avant d'ouvrir les inscriptions au public.

| Type d'alerte | Notification quand |
|---|---|
| Produit avec prix cible | Le prix actuel est inférieur ou égal à la cible |
| Produit sans prix cible | Le meilleur prix vient de baisser |
| Générale (`productId: "general"`) | Le prix de n'importe quel produit baisse |

Une même alerte notifie au plus une fois toutes les 24 heures. Passé ce délai, seule une baisse encore d'actualité est signalée.

---

## Tests et Assurance Qualité

Le projet intègre une suite de tests automatisés couvrant le backend et le frontend :

```bash
# Exécuter tous les tests du monorepo
npm test

# Exécuter uniquement les tests backend (Jest)
npm run test:backend

# Exécuter uniquement les tests frontend (Vitest)
npm run test:frontend

# Test de bout en bout du backend
npm run test:e2e

# Tests sur un vrai PostgreSQL : la base est VIDÉE, son nom doit finir par _test.
# Créez-la d'abord, puis définissez TEST_DATABASE_URL.
npm run test:db

# Typage et lint sans correction automatique (ce que vérifie la CI)
npm run typecheck
npm run lint:check

# Linting (frontend et backend)
npm run lint:all
```

---

## Intégration continue

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) s'exécute sur chaque pull request et sur `main` : installation, lint, typage, build, tous les tests, migrations sur un PostgreSQL 16 vide, concordance avec `schema.prisma`, seed et `npm audit`.

---

## Roadmap

- [ ] Support d'authentification utilisateur (JWT / OAuth2).
- [ ] Valider l'envoi Resend de bout en bout en préproduction et protéger l'inscription publique contre les abus.
- [ ] Webhook de notification (Discord, Slack, Telegram).
- [ ] Planifier la CLI de collecte après validation des sources marchandes.
