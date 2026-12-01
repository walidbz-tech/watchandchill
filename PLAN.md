# watchAndChill: plan et état du projet

> Lire ce fichier en premier à chaque nouvelle session. Le propriétaire ne code pas et ne relit pas le code : Claude écrit, pousse sur `main` et déploie. Aucun secret dans ce fichier ni dans le dépôt.

## Idée
Alternative à TV Time : suivre séries et animes, avec amis et activité. Usage : le propriétaire et quelques proches. Mobile d'abord (PWA à la fin). Interface et contenu en **anglais**.

## Stack
- Front : Vite + React + TypeScript (dossier `src/`)
- Séries : API TVmaze (sans clé). Animes : API AniList GraphQL (sans clé). Pas de films.
- Auth et base : Supabase, connexion par **lien magique** par email
- Hébergement : Cloudflare Pages, site statique, redéploiement automatique à chaque push sur `main`

## Identifiants (publics, sans secret)
- Dépôt : github.com/walidbz-tech/watchandchill (branche `main`)
- Site : https://watchandchill.pages.dev
- Supabase : projet `watchandchill`, id `jmdjdfbmpmphhbltnpdf`, région eu-west-3, organisation "walidbz-tech's Org"
- Cloudflare Pages : projet `watchandchill`, build `npm run build`, sortie `dist`
- La clé Supabase "publishable" est publique par conception (dans `src/lib/supabase.ts`). Ne jamais mettre la clé `service_role` dans le code.
- Supabase Auth : Site URL et Redirect URL = https://watchandchill.pages.dev

## Décisions
- Amis : ajout par **lien d'invitation** ; fil d'activité complet (statuts, notes, épisodes vus) ; j'aime et commentaires ; bouton **privé par titre** (`library.is_private`)
- Calendrier : prochains épisodes des titres suivis uniquement
- Stats : temps total passé, comparaison avec un ami
- Pas de notifications
- Envoi d'emails : l'envoi par défaut de Supabase est très limité ; brancher un service SMTP (par exemple Resend) avant d'inviter les proches

## Lots
1. FAIT : comptes par lien magique, statuts (planned / watching / completed / dropped), page "My list"
2. FAIT : épisodes vus (cases à cocher par épisode, tout cocher par saison), prochain épisode à regarder (fiche + page "My list"), un titre passe en "Watching" quand on coche un épisode
3. FAIT : calendrier des sorties (page /calendar) : prochains épisodes des titres "Watching" et "To watch", groupés par jour (séries : 3 prochains dans les 60 jours ; animes : prochain épisode avec l'heure)
4. FAIT : notes sur 10 (fiche du titre, affichées dans "My list") et page /stats (temps total regardé, épisodes vus, note moyenne, titres par statut, top 5). La comparaison avec un ami est au lot 5.
5. FAIT : amis par lien d'invitation (`/invite/:code`), page /friends (pseudo, lien, liste, retrait), fil d'activité /feed (statuts, notes, épisodes regroupés sur 30 min), j'aime et commentaires, comparaison /friends/:id (stats via la fonction `friend_stats`, titres communs, liste de l'ami). Tables : `friendships`, `invites`, `activity`, `reactions`, `comments`. Un titre marqué privé n'apparaît jamais chez les amis (liste, fil, stats), règle appliquée côté base par les règles d'accès (RLS).
6. FAIT : PWA installable (manifest, icônes dont maskable, service worker minimal : coquille hors ligne, jamais de cache des données), barre d'onglets en bas sur téléphone, zones sûres iPhone, champs 16 px (pas de zoom), `lang=en`. Fichiers : `public/manifest.webmanifest`, `public/sw.js`, `public/icon-*.png`. Le service worker n'est enregistré qu'en production.

## Base de données actuelle
- `profiles` (id = auth.users.id, username, créé par trigger à l'inscription)
- `library` (user_id, kind `tv`/`anime`, external_id, title, poster, year, status, is_private, timestamps ; unique par user + kind + external_id)
- `library` a aussi `rating` (1-10) et `runtime_minutes` (durée d'un épisode, complétée automatiquement)
- `watched_episodes` (user_id, kind, external_id, season, episode ; unique par épisode ; animes = saison 1)
- RLS activée : chaque utilisateur ne lit et ne modifie que ses lignes. Lot 5 : les amis lisent uniquement les titres non privés (voir `supabase/migrations/004_lot5_social.sql`).
- Les migrations sont appliquées via le connecteur Supabase ; une trace est dans `supabase/migrations/`.

## Notes de travail
- Dans l'environnement de Claude, `npm install` est impossible (réseau coupé) : le code n'est pas testé localement. Cloudflare compile à chaque push ; lire le journal de build en cas d'erreur.
- Pour pousser : `git -c push.negotiate=true push origin main` (l'avertissement "push negotiation failed" est sans conséquence).
- Interface Cloudflare et tableau de bord Supabase : via l'extension Claude in Chrome (le propriétaire doit être connecté).

## Tests et Storybook
- Tests de bout en bout : Playwright (`e2e/`, config `playwright.config.ts`), `npm run test:e2e`. Toutes les API (TVmaze, AniList, Supabase) sont simulées dans `e2e/fixtures.ts` : aucun appel réseau réel. Deux projets : desktop et mobile (Pixel 7).
- Storybook 8 : `npm run storybook` (stories dans `src/**/*.stories.tsx`, exclues du `tsc` de build). Pour chaque nouveau composant visuel, ajouter une story.
- Intégration continue : `.github/workflows/ci.yml` (build + type-check, build Storybook, tests Playwright) à chaque push sur `main`.
- Ces tests ont été écrits sans pouvoir les exécuter (pas de réseau dans l'environnement de Claude) : vérifier le premier run de la CI et corriger au besoin.
- Pour chaque nouveau lot : ajouter ou mettre à jour les tests Playwright correspondants.

## Ajout : abonnement calendrier (Google / Apple)
- Page /calendar : bloc "Add to Google or Apple Calendar" (liens Google, Apple/webcal, copier le lien, nouveau lien).
- Base : table `calendar_feeds` (jeton secret par utilisateur), fonctions `get_calendar_token` et `rotate_calendar_token`.
- Fonction Edge `calendar-feed` (sans JWT, accès par jeton) : lit les titres Watching et To watch, interroge TVmaze et AniList, renvoie un fichier .ics (90 jours, 8 épisodes par série max, 60 titres max). Événements "toute la journée" quand l'heure de diffusion est inconnue.
- Les applications de calendrier rafraîchissent le lien elles-mêmes (Google : souvent 12 à 24 h).
