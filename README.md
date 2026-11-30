# watchAndChill

Tracker de séries et d'animes. Front : Vite + React + TypeScript, Supabase (auth par lien magique + base).

- Séries : [TVmaze](https://www.tvmaze.com/api) (REST, gratuit, sans clé)
- Animes : [AniList](https://anilist.gitbook.io/anilist-apiv2-docs) (GraphQL, gratuit, sans clé)

## Lancer en local

    npm install
    npm run dev        # http://localhost:5173

## Déployer sur Cloudflare Pages (site statique)

1. Poussez le projet sur GitHub.
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git.
3. Build command : `npm run build` · Output directory : `dist`.
4. Chaque `git push` redéploie le site. (Fonctionne aussi sur GitHub Pages ou Vercel.)

`public/_redirects` fait fonctionner les routes React (`/tv/123`) sur Cloudflare Pages.

## Tests et Storybook

    npm run test:e2e           # tests Playwright (API simulées)
    npx playwright install     # une seule fois, pour télécharger les navigateurs
    npm run storybook          # catalogue de composants, http://localhost:6006

La CI GitHub (`.github/workflows/ci.yml`) lance le build, Storybook et les tests à chaque push.

## Prochaines étapes

- Supabase : authentification + tables `watchlist` et `watched_episodes`
- Statuts (à voir / en cours / terminé / abandonné) et épisodes vus
- Films (nécessiterait TMDB, qui demande une clé gratuite)
