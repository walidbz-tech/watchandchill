import { useEffect, useMemo, useState } from "react";
import type { Episode, Item } from "../api";
import { useAuth } from "../lib/auth";
import { epKey, episodeLabel, listWatched, nextUp, setEpisodes } from "../lib/episodes";
import type { Discussion } from "../lib/useDiscussion";
import CommentThread, { countInScope } from "./CommentThread";

interface Props {
  item: Item;
  episodes: Episode[];
  onChange?: () => void;
  discussion?: Discussion; // commentaires par épisode (absent : pas de bouton)
}

export default function EpisodeList({ item, episodes, onChange, discussion }: Props) {
  const [openThreads, setOpenThreads] = useState<Set<string>>(new Set());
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
                  <div className="episode-row">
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
                    {discussion && session && (
                      <button
                        className="btn episode-comments"
                        aria-expanded={openThreads.has(epKey(e.season, e.number))}
                        aria-label={`Comments on ${episodeLabel(item.kind, e)}`}
                        onClick={() =>
                          setOpenThreads((prev) => {
                            const next = new Set(prev);
                            const k = epKey(e.season, e.number);
                            if (next.has(k)) next.delete(k);
                            else next.add(k);
                            return next;
                          })
                        }
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.5A8 8 0 1 1 21 12Z" />
                        </svg>
                        {countInScope(discussion.comments, { season: e.season, episode: e.number }) || ""}
                      </button>
                    )}
                  </div>
                  {discussion && session && openThreads.has(epKey(e.season, e.number)) && (
                    <div className="episode-thread">
                      <CommentThread
                        discussion={discussion}
                        scope={{ season: e.season, episode: e.number }}
                        placeholder={`Comment on ${episodeLabel(item.kind, e)}…`}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}
