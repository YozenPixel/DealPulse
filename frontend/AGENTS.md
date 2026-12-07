# Frontend DealPulse

SPA **Vite + React 19** (TypeScript, Tailwind CSS v4). Ce n'est pas un projet Next.js.

- Routage : `react-router-dom` (`src/App.tsx`, pages dans `src/pages/`).
- Variables d'environnement : préfixe `VITE_`, lues via `import.meta.env`.
- Mode sombre : classe `.dark`, déclarée par `@custom-variant dark` dans `src/globals.css`.
- État serveur : TanStack Query ; état d'interface : Zustand.
- Vérifications : `npm run lint`, `npm test`, `npm run build`.
