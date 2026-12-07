# DealPulse Frontend

Tableau de bord de surveillance des prix et d'alertes, construit avec **Vite**, **React 19**, **TypeScript** et **Tailwind CSS v4**.

## Stack Technique

| Outil | Objectif |
|-------|----------|
| [Vite](https://vitejs.dev) | Serveur de développement et outil de build |
| [React 19](https://react.dev) | Framework UI |
| [TypeScript](https://www.typescriptlang.org) | Sécurité des types |
| [Tailwind CSS v4](https://tailwindcss.com) | Styles utilitaires |
| [TanStack Query](https://tanstack.com/query) | État serveur et récupération de données |
| [Zustand](https://github.com/pmndrs/zustand) | Gestion d'état côté client |
| [Lucide React](https://lucide.dev) | Icônes |
| [Radix Slot](https://www.radix-ui.com/primitives) | Primitives de composants polymorphes |
| [class-variance-authority](https://cva.style) | Logique de variantes de composants |

## Pour Commencer

### Prérequis

- Node.js 20.19+ ou 22.12+
- npm (ou votre gestionnaire de paquets préféré)

### Installation

```bash
npm install
```

### Développement

Démarrez le serveur de développement Vite (port 3000 par défaut) :

```bash
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000) dans votre navigateur.

L'application se recharge à chaud lorsque vous modifiez des fichiers sous `src/`.

### Build

```bash
npm run build
```

Exécute la vérification des types TypeScript suivie d'un build de production Vite. Les fichiers de sortie sont placés dans `dist/`.

### Prévisualisation

Prévisualisez le build de production localement :

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

Exécute ESLint avec la configuration TypeScript et les plugins React.

## Structure du Projet

```
frontend/
├── index.html            # Point d'entrée HTML (meta SEO, polices, script de thème)
├── vite.config.ts        # Configuration Vite + alias de chemins
├── tsconfig.json         # Configuration TypeScript
├── eslint.config.mjs     # Configuration ESLint flat (React + TypeScript)
├── postcss.config.mjs    # PostCSS (Tailwind v4 via @tailwindcss/postcss)
├── package.json
└── src/
    ├── main.tsx          # Point d'entrée React
    ├── App.tsx           # Composant racine (providers, layout)
    ├── globals.css       # Imports Tailwind + propriétés CSS personnalisées
    ├── vite-env.d.ts     # Déclarations de types du client Vite
    ├── pages/
    │   ├── Home.tsx      # Page d'accueil
    │   ├── Dashboard.tsx # Liste des produits suivis
    │   └── NotFound.tsx  # Page 404
    ├── components/
    │   ├── dashboard/    # ProductDashboard, SparklineChart
    │   ├── ui/           # Badge, Button, Card, FeedbackPanel, Input
    │   ├── navbar.tsx
    │   ├── footer.tsx
    │   ├── hero-alert-signup.tsx
    │   ├── price-alert-button.tsx
    │   ├── price-alert-modal.tsx
    │   ├── error-boundary.tsx
    │   ├── skip-link.tsx
    │   └── theme-watcher.tsx
    ├── lib/              # Utilitaires, constantes, formatage, données mock
    ├── providers/        # Provider TanStack Query
    ├── services/         # Clients API (alertes, produits)
    └── stores/           # Store Zustand UI (thème, menu mobile)
```

## Variables d'Environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `VITE_API_URL` | `http://localhost:4000` | URL de base de l'API backend |

Créez un fichier `.env` dans le répertoire `frontend/` pour remplacer les valeurs par défaut :

```env
VITE_API_URL=http://localhost:4000
```

> Les variables doivent être préfixées par `VITE_` pour être exposées au client.

## Alias de Chemins

`@/` correspond à `./src/`, vous pouvez donc importer comme ceci :

```ts
import { Button } from '@/components/ui/button';
import { API_BASE_URL } from '@/lib/api-config';
```

## Intégration Backend

Le frontend communique avec le backend NestJS via l'URL configurée `VITE_API_URL`. Pour une fonctionnalité complète :

1. Démarrez le backend : `cd ../backend && npm run start:dev`
2. Insérez les données de test : `npm run db:seed` (depuis `backend/`)
3. Assurez-vous que `VITE_API_URL` pointe vers le backend en cours d'exécution

Lorsque l'API est injoignable, le tableau de bord affiche des données de démonstration signalées par un bandeau. La création d'alerte échoue alors avec un message d'erreur.
