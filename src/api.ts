// APIs publiques SANS clé :
//  - TVmaze  (séries)  https://www.tvmaze.com/api
//  - AniList (animes)  https://anilist.gitbook.io/anilist-apiv2-docs  (GraphQL)

export type Kind = "tv" | "anime";

export interface Item {
  kind: Kind;
  id: number;
  title: string;
  year: string;
  poster: string | null;
  runtime?: number | null; // durée d'un épisode en minutes (renseignée sur les fiches détail)
}

export const todayLocal = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

export interface Upcoming {
  season: number;
  number: number;
  name: string;
  date: string; // YYYY-MM-DD
  time?: string; // heure locale, si connue (animes)
  start?: string; // instant de diffusion (ISO, UTC) si l'heure est connue ; sinon événement sur la journée
}

export interface Episode {
  season: number;
  number: number;
  name: string;
  airdate: string;
  aired: boolean; // déjà diffusé (donc cochable)
}

export interface Detail extends Item {
  synopsis: string;
  genres: string[];
  rating: number | null; // sur 10
  status: string;
  episodeCount: number | null;
  upcoming: Upcoming[]; // prochains épisodes à sortir (calendrier)
  episodes: Episode[]; // séries : tous les épisodes connus ; animes : épisodes déjà diffusés
}

const stripHtml = (html: string | null | undefined): string =>
  html ? (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "") : "";

/* ---------------- TVmaze ---------------- */

const TVMAZE = "https://api.tvmaze.com";

interface TvmazeShow {
  id: number;
  name: string;
  premiered: string | null;
  image: { medium: string; original: string } | null;
  summary: string | null;
  genres: string[];
  rating: { average: number | null };
  status: string;
  runtime: number | null;
  averageRuntime: number | null;
  _embedded?: {
    episodes?: {
      season: number;
      number: number | null;
      name: string;
      airdate: string;
      airtime?: string | null;
      airstamp?: string | null;
    }[];
  };
}

const tvItem = (s: TvmazeShow): Item => ({
  kind: "tv",
  id: s.id,
  title: s.name,
  year: s.premiered?.slice(0, 4) ?? "",
  poster: s.image?.medium?.replace("http://", "https://") ?? null,
});

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`Erreur API (${res.status})`);
  return res.json() as Promise<T>;
}

export async function searchTv(q: string): Promise<Item[]> {
  const r = await getJson<{ show: TvmazeShow }[]>(`${TVMAZE}/search/shows?q=${encodeURIComponent(q)}`);
  return r.map((x) => tvItem(x.show));
}

// Séries diffusées aujourd'hui en streaming (dédoublonnées)
export async function tvToday(): Promise<Item[]> {
  const date = todayLocal();
  const r = await getJson<{ _embedded?: { show: TvmazeShow } }[]>(`${TVMAZE}/schedule/web?date=${date}`);
  const seen = new Set<number>();
  const out: Item[] = [];
  for (const e of r) {
    const s = e._embedded?.show;
    if (s && !seen.has(s.id) && s.image) {
      seen.add(s.id);
      out.push(tvItem(s));
    }
  }
  return out.slice(0, 24);
}

export async function tvDetail(id: string): Promise<Detail> {
  const s = await getJson<TvmazeShow>(`${TVMAZE}/shows/${id}?embed=episodes`);
  const today = todayLocal();
  // On ignore les épisodes spéciaux sans numéro
  const eps: Episode[] = (s._embedded?.episodes ?? [])
    .filter((e) => e.number !== null)
    .map((e) => ({
      season: e.season,
      number: e.number as number,
      name: e.name,
      airdate: e.airdate,
      aired: !!e.airdate && e.airdate <= today,
    }));
  // Jusqu'à 3 prochains épisodes dans les 60 jours
  const limit = new Date(Date.now() + 60 * 86_400_000).toLocaleDateString("en-CA");
  const upcoming: Upcoming[] = eps
    .filter((e) => e.airdate && e.airdate >= today && e.airdate <= limit)
    .sort((a, b) => a.airdate.localeCompare(b.airdate) || a.season - b.season || a.number - b.number)
    .slice(0, 3)
    .map((e) => {
      const raw = (s._embedded?.episodes ?? []).find((r) => r.season === e.season && r.number === e.number);
      return {
        season: e.season,
        number: e.number,
        name: e.name,
        date: e.airdate,
        start: raw?.airtime && raw.airstamp ? raw.airstamp : undefined,
      };
    });
  return {
    ...tvItem(s),
    synopsis: stripHtml(s.summary),
    genres: s.genres,
    rating: s.rating.average,
    status: s.status,
    episodeCount: eps.length,
    runtime: s.runtime ?? s.averageRuntime ?? null,
    upcoming,
    episodes: eps,
  };
}

/* ---------------- AniList ---------------- */

const ANILIST = "https://graphql.anilist.co";

interface AniMedia {
  id: number;
  title: { romaji: string | null; english: string | null };
  coverImage: { large: string; extraLarge?: string };
  seasonYear: number | null;
  averageScore: number | null;
  description: string | null;
  genres: string[];
  episodes: number | null;
  status: string;
  duration?: number | null;
  nextAiringEpisode?: { episode: number; airingAt: number } | null;
}

async function anilist<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const r = await getJson<{ data: T }>(ANILIST, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  return r.data;
}

const animeItem = (m: AniMedia): Item => ({
  kind: "anime",
  id: m.id,
  title: m.title.english ?? m.title.romaji ?? "Sans titre",
  year: m.seasonYear ? String(m.seasonYear) : "",
  poster: m.coverImage.large,
});

const LIST_QUERY = `
query ($search: String, $sort: [MediaSort]) {
  Page(page: 1, perPage: 24) {
    media(type: ANIME, search: $search, sort: $sort, isAdult: false) {
      id title { romaji english } coverImage { large } seasonYear
    }
  }
}`;

// Sans texte : animes en tendance ; avec texte : recherche par pertinence
export async function listAnime(q?: string): Promise<Item[]> {
  const d = await anilist<{ Page: { media: AniMedia[] } }>(LIST_QUERY, {
    search: q || null,
    sort: q ? ["SEARCH_MATCH"] : ["TRENDING_DESC"],
  });
  return d.Page.media.map(animeItem);
}

const DETAIL_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id title { romaji english } coverImage { large extraLarge } seasonYear
    averageScore description(asHtml: false) genres episodes status
    duration
    nextAiringEpisode { episode airingAt }
  }
}`;

export async function animeDetail(id: string): Promise<Detail> {
  const d = await anilist<{ Media: AniMedia }>(DETAIL_QUERY, { id: Number(id) });
  const m = d.Media;
  // Épisodes déjà diffusés : avant le prochain à sortir, sinon tous
  const aired = m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : (m.episodes ?? 0);
  const episodes: Episode[] = Array.from({ length: Math.max(aired, 0) }, (_, i) => ({
    season: 1,
    number: i + 1,
    name: `Episode ${i + 1}`,
    airdate: "",
    aired: true,
  }));
  return {
    ...animeItem(m),
    poster: m.coverImage.extraLarge ?? m.coverImage.large,
    synopsis: stripHtml(m.description),
    genres: m.genres,
    rating: m.averageScore ? m.averageScore / 10 : null,
    status: m.status,
    episodeCount: m.episodes,
    runtime: m.duration ?? null,
    upcoming: m.nextAiringEpisode
      ? [
          {
            season: 1,
            number: m.nextAiringEpisode.episode,
            name: `Episode ${m.nextAiringEpisode.episode}`,
            date: new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleDateString("en-CA"),
            start: new Date(m.nextAiringEpisode.airingAt * 1000).toISOString(),
            time: new Date(m.nextAiringEpisode.airingAt * 1000).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]
      : [],
    episodes,
  };
}

// Cache en mémoire : évite de rappeler l'API pour un même titre
const detailCache = new Map<string, Promise<Detail>>();

export function detailCached(kind: Kind, id: string | number): Promise<Detail> {
  const key = `${kind}-${id}`;
  let p = detailCache.get(key);
  if (!p) {
    p = kind === "tv" ? tvDetail(String(id)) : animeDetail(String(id));
    p.catch(() => detailCache.delete(key));
    detailCache.set(key, p);
  }
  return p;
}
