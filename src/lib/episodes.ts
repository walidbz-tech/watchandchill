import type { Episode, Item, Kind } from "../api";
import { ensureWatching } from "./library";
import { supabase } from "./supabase";

export const epKey = (season: number, number: number) => `${season}-${number}`;

interface WatchedRow {
  kind: Kind;
  external_id: number;
  season: number;
  episode: number;
}

// Supabase renvoie au plus 1000 lignes par requête : on pagine pour les très longues séries.
async function fetchAllRows(
  build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<WatchedRow[]> {
  const out: WatchedRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as WatchedRow[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export async function listWatched(kind: Kind, externalId: number): Promise<Set<string>> {
  const rows = await fetchAllRows((from, to) =>
    supabase
      .from("watched_episodes")
      .select("kind, external_id, season, episode")
      .eq("kind", kind)
      .eq("external_id", externalId)
      .order("id")
      .range(from, to),
  );
  return new Set(rows.map((r) => epKey(r.season, r.episode)));
}

// Tous les épisodes vus de l'utilisateur, groupés par titre ("tv-123" -> {"1-1", "1-2", ...})
export async function listAllWatched(): Promise<Map<string, Set<string>>> {
  const rows = await fetchAllRows((from, to) =>
    supabase
      .from("watched_episodes")
      .select("kind, external_id, season, episode")
      .order("id")
      .range(from, to),
  );
  const map = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = `${r.kind}-${r.external_id}`;
    const set = map.get(key) ?? new Set<string>();
    set.add(epKey(r.season, r.episode));
    map.set(key, set);
  }
  return map;
}

type EpRef = Pick<Episode, "season" | "number">;

export async function setEpisodes(item: Item, eps: EpRef[], watched: boolean): Promise<void> {
  if (eps.length === 0) return;

  if (watched) {
    // D'abord la fiche dans la liste (le fil d'activité des amis en dépend), ensuite les épisodes
    await ensureWatching(item);
    const rows = eps.map((e) => ({
      kind: item.kind,
      external_id: item.id,
      season: e.season,
      episode: e.number,
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase
        .from("watched_episodes")
        .upsert(rows.slice(i, i + 500), {
          onConflict: "user_id,kind,external_id,season,episode",
          ignoreDuplicates: true,
        });
      if (error) throw new Error(error.message);
    }
    return;
  }

  // Suppression : une requête par saison
  const bySeason = new Map<number, number[]>();
  for (const e of eps) bySeason.set(e.season, [...(bySeason.get(e.season) ?? []), e.number]);
  for (const [season, numbers] of bySeason) {
    for (let i = 0; i < numbers.length; i += 200) {
      const { error } = await supabase
        .from("watched_episodes")
        .delete()
        .eq("kind", item.kind)
        .eq("external_id", item.id)
        .eq("season", season)
        .in("episode", numbers.slice(i, i + 200));
      if (error) throw new Error(error.message);
    }
  }
}

// Premier épisode déjà diffusé qu'on n'a pas encore vu
export function nextUp(episodes: Episode[], watched: Set<string>): Episode | null {
  const sorted = [...episodes].sort((a, b) => a.season - b.season || a.number - b.number);
  return sorted.find((e) => e.aired && !watched.has(epKey(e.season, e.number))) ?? null;
}

export const episodeLabel = (kind: Kind, e: Pick<Episode, "season" | "number">) =>
  kind === "tv" ? `S${e.season}E${e.number}` : `Ep ${e.number}`;
