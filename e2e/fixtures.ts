import { Page, Request, Route } from "@playwright/test";

const SUPABASE_REF = "jmdjdfbmpmphhbltnpdf";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
};

// Image 1x1 pixel pour toutes les affiches
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const isoDay = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

export const TV_SHOW = {
  id: 1,
  name: "Test Show",
  premiered: "2024-01-01",
  image: { medium: "https://static.tvmaze.com/p.jpg", original: "https://static.tvmaze.com/p.jpg" },
  summary: "<p>A <b>test</b> show.</p>",
  genres: ["Drama"],
  rating: { average: 8.1 },
  status: "Running",
  runtime: 45,
  averageRuntime: 45,
};

// 2 épisodes déjà diffusés + 1 à venir
const TV_EPISODES = [
  { season: 1, number: 1, name: "Pilot", airdate: isoDay(-14) },
  { season: 1, number: 2, name: "Second", airdate: isoDay(-7) },
  { season: 1, number: 3, name: "Third", airdate: isoDay(7), airtime: "21:00", airstamp: `${isoDay(7)}T20:00:00+00:00` },
];

const ANIME = {
  id: 10,
  title: { romaji: "Test Anime", english: "Test Anime" },
  coverImage: { large: "https://s4.anilist.co/p.jpg", extraLarge: "https://s4.anilist.co/p.jpg" },
  seasonYear: 2024,
  averageScore: 80,
  description: "An anime.",
  genres: ["Action"],
  episodes: 12,
  status: "RELEASING",
  duration: 24,
  nextAiringEpisode: { episode: 3, airingAt: Math.floor(Date.now() / 1000) + 3 * 86_400 },
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: CORS,
    body: JSON.stringify(body),
  });
}

/** Simule TVmaze et AniList + les images. À appeler au début de chaque test. */
export async function mockPublicApis(page: Page) {
  await page.route(/supabase\.co\/functions\/v1\/trending-refresh/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ status: "fresh" }) }),
  );
  await page.route(/static\.tvmaze\.com|s4\.anilist\.co/, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: PIXEL }),
  );

  await page.route(/api\.tvmaze\.com\/schedule\/web/, (route) =>
    json(route, [{ _embedded: { show: TV_SHOW } }]),
  );
  await page.route(/api\.tvmaze\.com\/search\/shows/, (route) => json(route, [{ score: 1, show: TV_SHOW }]));
  await page.route(/api\.tvmaze\.com\/shows\/\d+/, (route) =>
    json(route, { ...TV_SHOW, _embedded: { episodes: TV_EPISODES } }),
  );

  // Classement des séries (table top_shows)
  await page.route(/supabase\.co\/rest\/v1\/top_shows/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, [
      { id: 1, name: "Test Show", premiered: "2024-01-01", rating: 9.1, poster: "https://static.tvmaze.com/p.jpg" },
      { id: 2, name: "Second Show", premiered: "2023-05-05", rating: 8.4, poster: null },
    ]);
  });

  await page.route(/graphql\.anilist\.co/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const { query } = route.request().postDataJSON() as { query: string };
    if (query.includes("Media(")) return json(route, { data: { Media: ANIME } });
    return json(route, { data: { Page: { media: [ANIME] } } });
  });
}

/** Simule le endpoint d'envoi du lien magique. */
export async function mockMagicLink(page: Page) {
  await page.route(/supabase\.co\/auth\/v1\/otp/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {});
  });
}

export const FAKE_USER_ID = "00000000-0000-0000-0000-000000000001";
export const FRIEND_ID = "00000000-0000-0000-0000-000000000002";

const FAKE_USER = {
  id: FAKE_USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "test@example.com",
  app_metadata: {},
  user_metadata: {},
  created_at: "2024-01-01T00:00:00Z",
};

export interface LibraryRow {
  id: number;
  user_id: string;
  kind: "tv" | "anime";
  external_id: number;
  title: string;
  poster: string | null;
  year: string | null;
  status: "planned" | "watching" | "completed" | "dropped";
  is_private: boolean;
  rating: number | null;
  runtime_minutes: number | null;
  created_at: string;
  updated_at: string;
}

export const libraryRow = (over: Partial<LibraryRow>): LibraryRow => ({
  id: 1,
  user_id: FAKE_USER.id,
  kind: "tv",
  external_id: 1,
  title: "Test Show",
  poster: "https://static.tvmaze.com/p.jpg",
  year: "2024",
  status: "watching",
  is_private: false,
  rating: null,
  runtime_minutes: 45,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
  ...over,
});

/**
 * Simule un utilisateur connecté et une mini base Supabase en mémoire
 * (tables library et watched_episodes). Renvoie les tableaux pour pouvoir les inspecter.
 */
export async function loginAsFakeUser(page: Page, initialLibrary: LibraryRow[] = []) {
  const library: LibraryRow[] = [...initialLibrary];
  const watched: Record<string, unknown>[] = [];

  const session = {
    access_token: "fake.access.token",
    refresh_token: "fake-refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: FAKE_USER,
  };
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [`sb-${SUPABASE_REF}-auth-token`, JSON.stringify(session)],
  );

  await page.route(/supabase\.co\/auth\/v1\//, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, FAKE_USER);
  });

  // Commentaires : vides par défaut (les tests de discussion les remplacent avec mockDiscussion)
  await page.route(/supabase\.co\/(rest\/v1\/media_comment|storage\/v1\/)/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, []);
  });

  // Renvoie un objet si le client a demandé .single(), sinon un tableau
  const reply = (route: Route, rows: unknown[], status = 200) => {
    const wantsObject = (route.request().headers()["accept"] ?? "").includes("pgrst.object");
    return json(route, wantsObject ? (rows[0] ?? null) : rows, status);
  };

  await page.route(/supabase\.co\/rest\/v1\/library/, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === "GET") {
      const filter = new URL(req.url()).searchParams.get("user_id");
      const wanted = filter?.startsWith("eq.") ? filter.slice(3) : FAKE_USER_ID;
      return reply(route, library.filter((r) => r.user_id === wanted));
    }
    if (req.method() === "POST") {
      const body = req.postDataJSON() as Partial<LibraryRow> | Partial<LibraryRow>[];
      const created: LibraryRow[] = [];
      for (const item of Array.isArray(body) ? body : [body]) {
        const existing = library.find((r) => r.kind === item.kind && r.external_id === item.external_id);
        if (existing) {
          Object.assign(existing, item);
          created.push(existing);
        } else {
          const row = libraryRow({ ...item, id: library.length + 1 });
          library.push(row);
          created.push(row);
        }
      }
      return reply(route, created, 201);
    }
    // PATCH / DELETE : on répond "ok" sans modifier (non utilisés par les tests actuels)
    return route.fulfill({ status: 204, headers: CORS });
  });

  await page.route(/supabase\.co\/rest\/v1\/watched_episodes/, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === "GET") return json(route, watched);
    if (req.method() === "POST") {
      const body = req.postDataJSON() as Record<string, unknown> | Record<string, unknown>[];
      for (const item of Array.isArray(body) ? body : [body]) watched.push(item);
      return route.fulfill({ status: 201, headers: CORS });
    }
    return route.fulfill({ status: 204, headers: CORS });
  });

  return { library, watched };
}

/* ------------------------------------------------------------------ */
/* Amis, activité, invitations                                        */
/* ------------------------------------------------------------------ */

export interface ProfileFixture {
  id: string;
  username: string | null;
}

export interface ActivityFixture {
  id: number;
  user_id: string;
  type: "status" | "rating" | "episodes";
  kind: "tv" | "anime";
  external_id: number;
  title: string;
  poster: string | null;
  status: "planned" | "watching" | "completed" | "dropped" | null;
  rating: number | null;
  season: number | null;
  episode: number | null;
  episode_count: number | null;
  created_at: string;
  updated_at: string;
}

export const activityRow = (over: Partial<ActivityFixture>): ActivityFixture => ({
  id: 1,
  user_id: FRIEND_ID,
  type: "status",
  kind: "tv",
  external_id: 1,
  title: "Test Show",
  poster: "https://static.tvmaze.com/p.jpg",
  status: "watching",
  rating: null,
  season: null,
  episode: null,
  episode_count: null,
  created_at: new Date(Date.now() - 3_600_000).toISOString(),
  updated_at: new Date(Date.now() - 3_600_000).toISOString(),
  ...over,
});

export interface StatsFixture {
  minutes: number;
  episodes: number;
  titles: number;
  completed: number;
  avg_rating: number | null;
}

export interface SocialData {
  profiles: ProfileFixture[];
  friendships?: { id: number; user_low: string; user_high: string }[];
  activity?: ActivityFixture[];
  comments?: { id: number; activity_id: number; user_id: string; author_name: string; body: string; created_at: string }[];
  reactions?: { activity_id: number; user_id: string }[];
  inviteCode?: string;
  inviteInfo?: { username: string | null; already_friends: boolean } | null;
  stats?: Record<string, StatsFixture>;
}

async function mockRoute(page: Page, pattern: RegExp, handler: (route: Route, req: Request) => unknown) {
  await page.route(pattern, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return handler(route, route.request());
  });
}

const eqParam = (req: Request, name: string) => {
  const v = new URL(req.url()).searchParams.get(name);
  return v?.startsWith("eq.") ? v.slice(3) : null;
};

/**
 * Simule les tables et fonctions du lot 5. Renvoie les tableaux modifiables et la liste des appels
 * (par exemple "accept_invite:abc") pour que les tests puissent vérifier ce que l'application a envoyé.
 */
export async function mockSocial(page: Page, data: SocialData) {
  const profiles = data.profiles;
  const reactions = [...(data.reactions ?? [])];
  const comments = [...(data.comments ?? [])];
  const calls: string[] = [];

  await mockRoute(page, /supabase\.co\/rest\/v1\/profiles/, (route, req) => {
    if (req.method() === "PATCH") {
      const me = profiles.find((p) => p.id === FAKE_USER_ID);
      if (me) me.username = (req.postDataJSON() as { username: string }).username;
      return route.fulfill({ status: 204, headers: CORS });
    }
    const id = new URL(req.url()).searchParams.get("id") ?? "";
    let rows = profiles;
    if (id.startsWith("eq.")) rows = profiles.filter((p) => p.id === id.slice(3));
    else if (id.startsWith("in.")) {
      const ids = id.slice(4, -1).split(",").map((x) => x.replace(/"/g, ""));
      rows = profiles.filter((p) => ids.includes(p.id));
    }
    return json(route, rows);
  });

  await mockRoute(page, /supabase\.co\/rest\/v1\/invites/, (route) =>
    json(route, data.inviteCode ? [{ code: data.inviteCode }] : []),
  );

  await mockRoute(page, /supabase\.co\/rest\/v1\/friendships/, (route, req) => {
    if (req.method() === "DELETE") {
      calls.push("remove_friend");
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(route, data.friendships ?? []);
  });

  await mockRoute(page, /supabase\.co\/rest\/v1\/activity/, (route) =>
    json(
      route,
      (data.activity ?? []).map((a) => ({
        ...a,
        profiles: { username: profiles.find((p) => p.id === a.user_id)?.username ?? null },
      })),
    ),
  );

  await mockRoute(page, /supabase\.co\/rest\/v1\/reactions/, (route, req) => {
    if (req.method() === "POST") {
      const body = req.postDataJSON() as { activity_id: number };
      reactions.push({ activity_id: body.activity_id, user_id: FAKE_USER_ID });
      calls.push(`like:${body.activity_id}`);
      return route.fulfill({ status: 201, headers: CORS });
    }
    if (req.method() === "DELETE") {
      const activityId = Number(eqParam(req, "activity_id"));
      const index = reactions.findIndex((r) => r.activity_id === activityId && r.user_id === FAKE_USER_ID);
      if (index >= 0) reactions.splice(index, 1);
      calls.push(`unlike:${activityId}`);
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(route, reactions);
  });

  await mockRoute(page, /supabase\.co\/rest\/v1\/comments/, (route, req) => {
    if (req.method() === "POST") {
      const body = req.postDataJSON() as { activity_id: number; body: string };
      const row = {
        id: comments.length + 100,
        activity_id: body.activity_id,
        user_id: FAKE_USER_ID,
        author_name: profiles.find((p) => p.id === FAKE_USER_ID)?.username ?? "Someone",
        body: body.body,
        created_at: new Date().toISOString(),
      };
      comments.push(row);
      return json(route, row, 201);
    }
    if (req.method() === "DELETE") {
      const id = Number(eqParam(req, "id"));
      const index = comments.findIndex((c) => c.id === id);
      if (index >= 0) comments.splice(index, 1);
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(route, comments);
  });

  await mockRoute(page, /supabase\.co\/rest\/v1\/rpc\/get_invite_info/, (route) =>
    json(route, data.inviteInfo ? [data.inviteInfo] : []),
  );
  await mockRoute(page, /supabase\.co\/rest\/v1\/rpc\/accept_invite/, (route, req) => {
    calls.push(`accept_invite:${(req.postDataJSON() as { p_code: string }).p_code}`);
    return json(route, data.inviteInfo?.username ?? "alice");
  });
  await mockRoute(page, /supabase\.co\/rest\/v1\/rpc\/rotate_invite/, (route) => {
    calls.push("rotate_invite");
    return json(route, "rotated-code");
  });
  await mockRoute(page, /supabase\.co\/rest\/v1\/rpc\/friend_stats/, (route, req) => {
    const who = (req.postDataJSON() as { p_friend: string }).p_friend;
    const stats = data.stats?.[who] ?? { minutes: 0, episodes: 0, titles: 0, completed: 0, avg_rating: null };
    return json(route, [stats]);
  });

  return { profiles, reactions, comments, calls };
}

/* ------------------------------------------------------------------ */
/* Commentaires sur les titres et épisodes (texte, image, audio)      */
/* ------------------------------------------------------------------ */

export interface CommentFixture {
  id: number;
  user_id: string;
  kind: "tv" | "anime";
  external_id: number;
  season: number | null;
  episode: number | null;
  parent_id: number | null;
  author_name: string;
  body: string | null;
  image_path: string | null;
  audio_path: string | null;
  audio_seconds: number | null;
  deleted: boolean;
  created_at: string;
  updated_at: string;
  media_comment_reactions: { user_id: string; emoji: string }[];
}

export const commentRow = (over: Partial<CommentFixture>): CommentFixture => ({
  id: 1,
  user_id: FRIEND_ID,
  kind: "tv",
  external_id: 1,
  season: null,
  episode: null,
  parent_id: null,
  author_name: "alice",
  body: "Loved it",
  image_path: null,
  audio_path: null,
  audio_seconds: null,
  deleted: false,
  created_at: new Date(Date.now() - 3_600_000).toISOString(),
  updated_at: new Date(Date.now() - 3_600_000).toISOString(),
  media_comment_reactions: [],
  ...over,
});

/** Simule les commentaires, leurs réactions et le stockage des fichiers (images, audio). */
export async function mockDiscussion(page: Page, initial: CommentFixture[] = []) {
  const comments: CommentFixture[] = [...initial];
  const uploads: { path: string; type: string }[] = [];
  let nextId = 1000;

  await mockRoute(page, /supabase\.co\/rest\/v1\/media_comments/, (route, req) => {
    const method = req.method();
    if (method === "POST") {
      const b = req.postDataJSON() as Partial<CommentFixture>;
      const now = new Date().toISOString();
      comments.push(
        commentRow({
          id: nextId++,
          user_id: FAKE_USER_ID,
          author_name: "tester",
          kind: b.kind,
          external_id: b.external_id,
          season: b.season ?? null,
          episode: b.episode ?? null,
          parent_id: b.parent_id ?? null,
          body: b.body ?? null,
          image_path: b.image_path ?? null,
          audio_path: b.audio_path ?? null,
          audio_seconds: b.audio_seconds ?? null,
          created_at: now,
          updated_at: now,
        }),
      );
      return route.fulfill({ status: 201, headers: CORS });
    }
    if (method === "PATCH") {
      const id = Number(eqParam(req, "id"));
      const row = comments.find((c) => c.id === id);
      const b = req.postDataJSON() as Partial<CommentFixture>;
      if (row) {
        if (b.deleted) Object.assign(row, { deleted: true, body: null, image_path: null, audio_path: null });
        else if ("body" in b) row.body = b.body ?? null;
        row.updated_at = new Date(Date.now() + 5000).toISOString();
      }
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (method === "DELETE") {
      const id = Number(eqParam(req, "id"));
      const index = comments.findIndex((c) => c.id === id);
      if (index >= 0) comments.splice(index, 1);
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(route, comments);
  });

  await mockRoute(page, /supabase\.co\/rest\/v1\/media_comment_reactions/, (route, req) => {
    const method = req.method();
    if (method === "POST") {
      const b = req.postDataJSON() as { comment_id: number; emoji: string };
      const row = comments.find((c) => c.id === b.comment_id);
      if (row) {
        row.media_comment_reactions = row.media_comment_reactions.filter((r) => r.user_id !== FAKE_USER_ID);
        row.media_comment_reactions.push({ user_id: FAKE_USER_ID, emoji: b.emoji });
      }
      return route.fulfill({ status: 201, headers: CORS });
    }
    if (method === "DELETE") {
      const id = Number(eqParam(req, "comment_id"));
      const row = comments.find((c) => c.id === id);
      if (row) row.media_comment_reactions = row.media_comment_reactions.filter((r) => r.user_id !== FAKE_USER_ID);
      return route.fulfill({ status: 204, headers: CORS });
    }
    return json(route, []);
  });

  // Stockage : envoi, liens temporaires, lecture des fichiers, suppression
  await mockRoute(page, /supabase\.co\/storage\/v1\//, (route, req) => {
    const url = new URL(req.url());
    const method = req.method();
    if (method === "POST" && url.pathname.includes("/object/sign/")) {
      const { paths } = req.postDataJSON() as { paths: string[] };
      return json(
        route,
        paths.map((path) => ({ error: null, path, signedURL: `/object/sign/comment-media/${path}?token=t` })),
      );
    }
    if (method === "POST" && url.pathname.includes("/object/comment-media/")) {
      uploads.push({ path: decodeURIComponent(url.pathname.split("/object/comment-media/")[1]), type: req.headers()["content-type"] ?? "" });
      return json(route, { Key: "ok" });
    }
    if (method === "DELETE") return json(route, []);
    // lecture d'un fichier : une image 1x1 suffit (le test vérifie seulement la présence)
    if (url.pathname.endsWith(".png") || url.pathname.endsWith(".jpg") || url.pathname.endsWith(".gif")) {
      return route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: PIXEL });
    }
    return route.fulfill({ status: 200, contentType: "audio/webm", headers: CORS, body: Buffer.from("x") });
  });

  return { comments, uploads };
}
