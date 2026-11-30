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
}

export interface Episode {
  season: number;
  number: number | null;
  name: string;
  airdate: string;
}

export interface Detail extends Item {
  synopsis: string;
  genres: string[];
  rating: number | null; // sur 10
  status: string;
  episodeCount: number | null;
  episodes: Episode[]; // vide pour les animes (on n'a que le nombre)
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
  _embedded?: { episodes?: { season: number; number: number | null; name: string; airdate: string }[] };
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
  const date = new Date().toISOString().slice(0, 10);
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
  const eps = s._embedded?.episodes ?? [];
  return {
    ...tvItem(s),
    synopsis: stripHtml(s.summary),
    genres: s.genres,
    rating: s.rating.average,
    status: s.status,
    episodeCount: eps.length,
    episodes: eps.map((e) => ({ season: e.season, number: e.number, name: e.name, airdate: e.airdate })),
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
  }
}`;

export async function animeDetail(id: string): Promise<Detail> {
  const d = await anilist<{ Media: AniMedia }>(DETAIL_QUERY, { id: Number(id) });
  const m = d.Media;
  return {
    ...animeItem(m),
    poster: m.coverImage.extraLarge ?? m.coverImage.large,
    synopsis: stripHtml(m.description),
    genres: m.genres,
    rating: m.averageScore ? m.averageScore / 10 : null,
    status: m.status,
    episodeCount: m.episodes,
    episodes: [],
  };
}
