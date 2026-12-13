# Vivabox — app bénéficiaire (appben)

Application web (PWA) où le bénéficiaire d'un coffret Vivabox active son code, explore la carte des expériences et réserve. Déployée sur Vercel : https://app.vivabox.com.co.

Stack : Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Supabase, Leaflet, Resend, Wompi.

> Cette version de Next.js a des changements incompatibles avec les versions précédentes : lire `node_modules/next/dist/docs/` avant de modifier les conventions du framework (voir `AGENTS.md`).

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis renseigner les valeurs
npm run dev                  # http://localhost:3000
```

Les variables d'environnement sont documentées dans `.env.example` (Supabase, Wompi, Resend, secrets internes). Ne jamais committer `.env.local`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm start` | Build et serveur de production |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | ESLint (0 erreur attendue ; les warnings sont suivis) |
| `npm test` | Tests unitaires Vitest (`lib/**/*.test.ts`) |

La CI (GitHub Actions, `.github/workflows/ci.yml`) lance typecheck, lint, tests et build sur chaque push et pull request vers `dev` et `main`.

## Déploiements Vercel

Vercel ne construit que `dev` (production) et les branches `preview/**` (`vercel.json`), pour tenir dans le stockage du plan gratuit. Pousser une branche de PR ne construit rien. Pour prévisualiser une PR, lancer ceci depuis sa branche (l'adresse est dans le tableau de bord Vercel), puis supprimer la branche `preview/` après relecture :

```sh
git push -f origin "$(git commit-tree 'HEAD^{tree}' -p HEAD -m preview):refs/heads/preview/ma-branche"
git push origin --delete preview/ma-branche
```

Le commit jetable est nécessaire : un commit déjà présent sur GitHub, poussé tel quel sur `preview/`, n'a rien construit lors des essais.

## Structure

- `app/` : pages et routes API (`app/api/…`)
- `components/` : composants UI par domaine (carte, filtres, réservation…)
- `lib/` : logique métier et utilitaires (âge/majorité, vigencia, formulaires de réservation, téléphone, paiement du supplément, services Supabase/email)
- `docs/` : SQL de migration (`docs/sql/`) et notes d'analyse

## Écosystème

Cette app partage sa base Supabase et son compte Wompi avec le site vitrine, et reçoit/envoie des événements à `vivabox-operativo` (secret `INTERNAL_API_SECRET`). Les migrations SQL de `docs/sql/` doivent être appliquées à la main sur Supabase.

## Dette technique connue

- Les règles React Compiler (`set-state-in-effect`, `refs`, `immutability`) sont en warning dans `eslint.config.mjs` : à traiter écran par écran maintenant que des tests existent.
- Peu de tests : seule la logique pure de `lib/` est couverte.
- Gros fichiers à découper : `app/reservar/seguimiento/[bookingId]/page.tsx`, `app/activar/datos/page.tsx`, `app/reservar/fechas/page.tsx`.
