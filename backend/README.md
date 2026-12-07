# DealPulse API (Backend)

API REST propulsée par **NestJS 11**, **Prisma 7** et **PostgreSQL 16**.

## Modules et Fonctionnalités

- **ProductsModule** : Consultation paginée des produits, filtrage par recherche/catégorie, cache mémoire réactif et endpoints d'ingestion de prix (`POST /products/ingest`).
- **AlertsModule** : Gestion des seuils d'alertes par email, évaluation automatique des baisses de prix et dispatch de notifications (`MailerService`).
- **PrismaModule** : Couche d'accès aux données PostgreSQL avec indexation optimisée.
- **Sécurité** : Protection brute-force et rate limiting (`@nestjs/throttler`), en-têtes HTTP sécurisés (`helmet`), politique CORS stricte et validation des DTOs (`class-validator`).
- **Observabilité** : Intercepteur global de latence et journalisation HTTP (`LoggingInterceptor`), filtre d'exceptions uniforme (`AllExceptionsFilter`).
- **Configuration** : Validation de schéma au démarrage (`env.validation.ts`).

## Scripts Utiles

```bash
# Lancer en développement (rechargement à chaud)
npm run start:dev

# Compiler pour la production
npm run build

# Exécuter les tests unitaires (Jest)
npm test

# Diagnostiquer la base (lecture seule)
npm run db:check

# Appliquer les migrations Prisma
npm run db:deploy

# Insérer les données de test
npm run db:seed
```

## Variables d'Environnement

Définies dans `backend/.env` :
- `DATABASE_URL` : URL de connexion PostgreSQL
- `PORT` : Port d'écoute (défaut: 4000)
- `CORS_ORIGIN` : Origines autorisées séparées par des virgules
- `ADMIN_API_KEY` : Clé des routes d'administration (obligatoire en production)

Voir le [README principal](../README.md) pour l'installation complète.
