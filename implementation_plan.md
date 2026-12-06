# Implementation Plan

## Overview

Stabiliser DealPulse et valider le parcours « offre fraîche → prix correct → alerte réellement reçue » avant une ouverture publique.

Le cahier des charges local est vide : ce périmètre s'appuie sur le README, le document de reprise et le code de `feat/frontend-aliexpress`. Le distant `feat/architecture` contient `93a6183` ; le chantier Hono/frontend/crawler existe dans les modifications locales. Préserver ce travail et ne pas pousser, committer ou modifier la base utilisateur sans demande séparée.

## Types

- Contrats `shared/index.d.ts` : `Product.price: number | null` pour le prix actuel, dates de `PricePoint` en ISO UTC, `ProductDetail.bestOfferId: string | null`, fraîcheur distincte du dernier prix observé pour chaque offre. Livrer API et frontend ensemble.
- Lot collecte : séparer disponibilité confirmée, rupture confirmée et disponibilité inconnue ; distinguer un relevé tarifé, une rupture sans prix et un échec. Ne pas inférer le stock depuis un prix seul.
- Lot email : `MailTransport.send(message): Promise<{ providerMessageId: string }>` ; contenu et clé d'idempotence stables par ligne. L'acceptation fournisseur ne prouve pas la réception.

## Files

- Prix/stock : `backend/src/products/{best-price,products.mapper,ingestion.service}.ts`, `backend/src/alerts/alert-evaluation.service.ts`, `shared/index.d.ts`, `frontend/src/pages/ProductDetail.tsx`, `frontend/src/components/dashboard/`, `frontend/src/lib/{format,i18n,mock-data}.ts` et tests associés.
- Stabilisation : `README.md`, `../Session Continue/CONTINUATION.md`, `.github/workflows/ci.yml`, `backend/src/{app,main}.ts` et `backend/src/common/http/validation.ts`. Conserver `/ping` et ajouter ensuite une route de disponibilité PostgreSQL. Appliquer le plafond de 100 Kio avant lecture complète du corps. Harmoniser les scripts `db:setup`.
- Collecte : `crawler-service/src/{sync,cli}.ts`, `crawler-service/src/adapters/`, `backend/src/routes/products.routes.ts`, `backend/src/products/products.service.ts`. Ajouter une migration si le nouvel état l'exige, sans réécrire les migrations existantes.
- Email : ajouter `backend/src/alerts/mail-transport.ts`, adapter l'outbox, le mailer, la validation d'environnement et `backend/.env.example`. Documenter HTTPS, configuration anti-abus et exploitation. Aucun déplacement ni suppression supplémentaire prévu.

## Functions

- `selectCurrentOffer(offers, now)` dans `backend/src/products/best-price.ts` : sélectionner l'offre explicitement en stock au prix minimal et dont le dernier relevé est frais à l'instant `now`. Une offre périmée ne devient pas courante après un simple échec de contrôle.
- `mapProductToDto` et `mapProductDetailToDto` dans `backend/src/products/products.mapper.ts` : publier le prix courant et son offre, sans confondre l'historique avec la disponibilité actuelle.
- `computeBuyingVerdict(history, currentPrice, now)` dans `frontend/src/lib/format.ts` : traiter les 30 derniers jours et renvoyer un état « données insuffisantes » si nécessaire.
- `syncStaleOffers` dans `crawler-service/src/sync.ts` : borner les appels, valider les résultats et préserver les succès partiels ; renvoyer le même horodatage pour une même observation lors d'un rejeu.
- `parseJsonBody<T>` dans `backend/src/common/http/validation.ts` : conserver validation et erreurs HTTP ; imposer le plafond sur le flux entrant.

## Classes

- `AlertEvaluationService` : appliquer disponibilité et fraîcheur aux alertes à seuil, aux baisses par produit et aux alertes générales.
- `ProductsService` et `IngestionService` : sélectionner les offres réellement dues ; ne pas actualiser le stock ou la fraîcheur en rejouant une ancienne observation.
- `MailerService` et `OutboxService` : injecter le transport réel, encadrer les délais/reprises et refuser la simulation en production. Ne pas exposer jetons ni adresses complètes.
- `AliExpressAdapter` et `PlaywrightAdapter` : confirmer le stock seulement lorsque la source le prouve. Vérifier devise, variante, zone et prix du compte partenaire avant planification.

## Dependencies

Conserver Hono, Zod, Prisma/PostgreSQL, React/Vite et Playwright. Pas de SDK imposé pour les intégrations HTTP. Le fournisseur email, l'hébergement et les accès marchands sont des prérequis de mise en service, pas du lot de correction local.

## Testing

- Couvrir offre périmée, toutes en rupture, stock rétabli, prix nul, historique conservé et non-déclenchement d'alertes. Rejouer les tests unitaires, HTTP simulés, frontend et crawler, le lint, le typage et le build.
- Sur une base jetable `_test`, appliquer les neuf migrations, vérifier la concordance du schéma et tester en présence de données. Exécuter `db:check` avant toute opération ultérieure sur la base utilisateur.
- Tester collecte avec pannes partielles et vérification réelle autorisée. En préproduction, tester dans une boîte contrôlée : inscription, réception, confirmation, alerte puis désabonnement. Vérifier le frontend au clavier et sur mobile en FR/EN, ainsi que les erreurs 404 et réseau.

## Implementation Order

1. Préserver le travail local et actualiser la documentation de reprise.
2. Rejouer installation, typecheck, lint, build, tests et migrations jetables ; préparer la revue Hono et la PR.
3. Livrer ensemble les contrats de prix, le backend, les alertes et le frontend.
4. Brancher l'email transactionnel, valider le domaine et protéger l'inscription côté serveur ; recetter en préproduction.
5. Valider un petit catalogue autorisé, puis planifier la CLI sans chevauchement et superviser les résultats.
6. Recetter sur l'hébergement et la base cibles avec l'utilisateur. Reporter comptes, webhooks, multi-devises et analyse avancée après ce jalon.