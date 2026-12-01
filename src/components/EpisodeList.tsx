import { useEffect, useMemo, useState } from "react";
import type { Episode, Item } from "../api";
import { useAuth } from "../lib/auth";
import { epKey, episodeLabel, listWatched, nextUp, setEpisodes } from "../lib/episodes";

interface Props {
  item: Item;
  episodes: Episode[];
  onChange?: () => void;
}

export default function EpisodeList({ item, episodes, onChange }: Props) {
  const { session } = useAuth();
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setWatched(new Set());
      return;
    }
    listWatched(item.kind, item.id)
      .then(setWatched)
      .catch((e: Error) => setError(e.message));
  }, [session, item.kind, item.id]);

  const seasons = useMemo(() => {
    const map = new Map<number, Episode[]>();
    const sorted = [...episodes].sort((a, b) => a.season - b.season || a.number - b.number);
    for (const e of sorted) map.set(e.season, [...(map.get(e.season) ?? []), e]);
    return map;
  }, [episodes]);

  if (episodes.length === 0) return <p className="meta">No episodes available yet.</p>;

  const isWatched = (e: Episode) => watched.has(epKey(e.season, e.number));
  const airedCount = episodes.filter((e) => e.aired).length;
  const watchedCount = episodes.filter((e) => e.aired && isWatched(e)).length;
  const next = nextUp(episodes, watched);

  // Mise à jour optimiste : on affiche tout de suite, on annule si la base refuse
  async function apply(eps: Episode[], value: boolean) {
    if (eps.length === 0) return;
    const before = watched;
    const after = new Set(before);
    for (const e of eps) {
      if (value) after.add(epKey(e.season, e.number));
      else after.delete(epKey(e.season, e.number));
    }
    setWatched(after);
    setError(null);
    try {
      await setEpisodes(item, eps, value);
      onChange?.();
    } catch (e) {
      setWatched(before);
      setError((e as Error).message);
    }
  }

  return (
    <section className="episodes-section">
      <h3>Episodes</h3>
      {session && (
        <p className="progress">
          Watched {watchedCount} / {airedCount} aired
          {next ? (
            <>
              {" · "}Next up: <strong>{episodeLabel(item.kind, next)}</strong> {next.name}{" "}
              <button className="btn" onClick={() => apply([next], true)}>
                Mark as watched
              </button>
            </>
          ) : airedCount > 0 ? (
            " · You're up to date"
          ) : null}
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {[...seasons.entries()].map(([season, eps]) => {
        const aired = eps.filter((e) => e.aired);
        const seasonWatched = aired.filter(isWatched).length;
        const allWatched = aired.length > 0 && seasonWatched === aired.length;
        return (
          <details key={season} open={seasons.size === 1 || next?.season === season}>
            <summary>
              {item.kind === "tv" ? `Season ${season}` : "All episodes"} ({seasonWatched}/{aired.length})
            </summary>
            {session && aired.length > 0 && (
              <button
                className="btn"
                onClick={() => (allWatched ? apply(aired, false) : apply(aired.filter((e) => !isWatched(e)), true))}
              >
                {allWatched ? "Unmark all" : "Mark all as watched"}
              </button>
            )}
            <ul className="episodes">
              {eps.map((e) => (
                <li key={epKey(e.season, e.number)}>
                  <label className={e.aired ? "" : "upcoming"}>
                    <input
                      type="checkbox"
                      disabled={!session || !e.aired}
                      checked={isWatched(e)}
                      onChange={() => apply([e], !isWatched(e))}
                    />{" "}
                    {e.number}. {e.name}{" "}
                    <span className="meta">{e.aired ? e.airdate : e.airdate ? `airs ${e.airdate}` : "TBA"}</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}
