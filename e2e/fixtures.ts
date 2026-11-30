import { Page, Route } from "@playwright/test";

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
  { season: 1, number: 3, name: "Third", airdate: isoDay(7) },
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

const FAKE_USER = {
  id: "00000000-0000-0000-0000-000000000001",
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

  // Renvoie un objet si le client a demandé .single(), sinon un tableau
  const reply = (route: Route, rows: unknown[], status = 200) => {
    const wantsObject = (route.request().headers()["accept"] ?? "").includes("pgrst.object");
    return json(route, wantsObject ? (rows[0] ?? null) : rows, status);
  };

  await page.route(/supabase\.co\/rest\/v1\/library/, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === "GET") return reply(route, library);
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
