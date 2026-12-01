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

## Ajout : ajouter les prochains épisodes à Google Agenda / Apple Calendrier
- Fiche d'un titre : bloc "Add to your calendar" avec, pour chaque prochain épisode (3 max, 60 jours), un bouton Google (ouvre Google Agenda avec l'événement pré-rempli) et un bouton Apple (télécharge un fichier .ics que l'app Calendrier ajoute), plus "Add all" (un .ics avec tous les épisodes).
- Tout est généré dans le navigateur (aucune table, aucune fonction serveur). Fichiers : `src/lib/calendarLinks.ts`, `src/components/AddToCalendar.tsx`.
- Google n'accepte qu'un événement par lien : épisode par épisode. Pas d'abonnement par lien : choix de l'utilisateur.

## Ajout : page Trending (/trending, publique)
- Classement des mieux notés : filtres Series / Anime, période (30 derniers jours, 12 derniers mois, tout le temps, selon la date de début) et genre (Horror, War, Crime...).
- Anime : requête directe à AniList (tri par note, filtre de genre et de date, popularité minimale pour écarter les titres obscurs).
- Séries : TVmaze n'a pas de classement, donc table `top_shows` (copie des séries notées de TVmaze : note, popularité, genres, affiche). Les genres Series incluent War ; ceux d'Anime non (AniList n'a pas ce genre).
- Remplissage : fonction Edge `trending-sync` (protégée par une clé stockée dans `private.app_secrets`, vérifiée par `check_sync_key`), 12 pages TVmaze par appel. Mise à jour hebdomadaire par pg_cron (voir ci-dessous).
- Seuils de popularité (poids TVmaze) : mois 0, an 40, tout le temps 70. Anime : 300 / 5000 / 20000.

## Ajout : commentaires sur les titres et les épisodes
- Fiche d'un titre : section "Discussion" (titre entier) et un fil par épisode (bouton bulle avec compteur). Chaque commentaire peut mélanger texte (2000 caractères), image ou GIF (envoyé depuis l'appareil, 10 Mo max) et message vocal (micro, 2 minutes max).
- Actions : ajouter, modifier (le texte), supprimer (si des réponses existent, le commentaire devient "removed" et le fil reste), répondre (un niveau), réagir comme sur Messenger (une réaction par personne : 👍 ❤️ 😂 😮 😢 😡 ; en choisir une autre remplace, la même retire).
- Visibilité : l'auteur et ses amis (même règle que le reste de l'app).
- Base : tables `media_comments` et `media_comment_reactions`, triggers (nom de l'auteur, validité des réponses, seul le texte est modifiable), stockage privé `comment-media` (un dossier par auteur, lecture par l'auteur et ses amis, liens temporaires d'1 h). Fichiers côté code : `src/lib/mediaComments.ts`, `useRecorder.ts`, `useDiscussion.ts`, composants `CommentThread`, `CommentItem`, `CommentComposer`.
- Pas de recherche de GIF intégrée : il faudrait une clé API Giphy ou Tenor.
