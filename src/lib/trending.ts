import type { Item, Kind } from "../api";
import { supabase } from "./supabase";

export type Period = "month" | "year" | "all";

export const PERIODS: { id: Period; label: string }[] = [
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
];

export const GENRES: Record<Kind, string[]> = {
  tv: [
    "Drama", "Comedy", "Crime", "Thriller", "Horror", "War", "Science-Fiction", "Fantasy", "Action", "Adventure",
    "Mystery", "Romance", "Supernatural", "Family", "History", "Medical", "Legal", "Music", "Sports", "Western",
  ],
  anime: [
    "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mecha", "Music", "Mystery", "Psychological",
    "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
  ],
};

export interface RankedItem extends Item {
  score: number; // note sur 10
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const WINDOW_DAYS: Record<Exclude<Period, "all">, number> = { month: 30, year: 365 };

// Séries peu connues avec une très bonne note : on exige une popularité minimale (le "poids" TVmaze, de 0 à 100)
const MIN_TV_WEIGHT: Record<Period, number> = { month: 0, year: 40, all: 70 };
const MIN_ANIME_POPULARITY: Record<Period, number> = { month: 300, year: 5000, all: 20000 };

const LIMIT = 48;

interface TopShowRow {
  id: number;
  name: string;
  premiered: string;
  rating: number;
  poster: string | null;
}

export async function topSeries(period: Period, genre: string | null): Promise<RankedItem[]> {
  let q = supabase
    .from("top_shows")
    .select("id, name, premiered, rating, poster")
    .gte("weight", MIN_TV_WEIGHT[period])
    .lte("premiered", new Date().toLocaleDateString("en-CA"));
  if (period !== "all") q = q.gte("premiered", daysAgo(WINDOW_DAYS[period]).toLocaleDateString("en-CA"));
  if (genre) q = q.contains("genres", [genre]);
  const { data, error } = await q.order("rating", { ascending: false }).order("weight", { ascending: false }).limit(LIMIT);
  if (error) throw new Error(error.message);
  return ((data ?? []) as TopShowRow[]).map((s) => ({
    kind: "tv",
    id: s.id,
    title: s.name,
    year: s.premiered.slice(0, 4),
    poster: s.poster,
    score: Number(s.rating),
  }));
}

interface AniTop {
  id: number;
  title: { romaji: string | null; english: string | null };
  coverImage: { large: string | null };
  seasonYear: number | null;
  averageScore: number | null;
}

const TOP_ANIME_QUERY = `
query ($genre: String, $since: FuzzyDateInt, $popularity: Int) {
  Page(page: 1, perPage: ${LIMIT}) {
    media(type: ANIME, format_in: [TV, TV_SHORT, ONA], sort: SCORE_DESC, isAdult: false,
          genre: $genre, startDate_greater: $since, popularity_greater: $popularity) {
      id title { romaji english } coverImage { large } seasonYear averageScore
    }
  }
}`;

export async function topAnime(period: Period, genre: string | null): Promise<RankedItem[]> {
  const since = period === "all" ? null : Number(daysAgo(WINDOW_DAYS[period]).toISOString().slice(0, 10).replace(/-/g, ""));
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query: TOP_ANIME_QUERY,
      variables: { genre, since, popularity: MIN_ANIME_POPULARITY[period] },
    }),
  });
  if (!res.ok) throw new Error(`Could not load anime (${res.status}).`);
  const media = ((await res.json()).data?.Page?.media ?? []) as AniTop[];
  return media
    .filter((m) => m.averageScore)
    .map((m) => ({
      kind: "anime" as const,
      id: m.id,
      title: m.title.english ?? m.title.romaji ?? "Untitled",
      year: m.seasonYear ? String(m.seasonYear) : "",
      poster: m.coverImage.large,
      score: (m.averageScore as number) / 10,
    }));
}

export const topRated = (kind: Kind, period: Period, genre: string | null) =>
  kind === "tv" ? topSeries(period, genre) : topAnime(period, genre);
