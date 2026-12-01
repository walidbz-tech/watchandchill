import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { detailCached } from "../api";
import MediaCard from "../components/MediaCard";
import { useAuth } from "../lib/auth";
import { episodeLabel, listAllWatched, nextUp } from "../lib/episodes";
import { LibraryEntry, STATUS_LABELS, STATUS_ORDER, listLibrary } from "../lib/library";

export default function Library() {
  const { session, loading } = useAuth();
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nextLabels, setNextLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!session) return;
    listLibrary()
      .then(setEntries)
      .catch((e: Error) => setError(e.message));
  }, [session]);

  // Pour les titres "Watching" : calcule le prochain épisode à voir (un titre à la fois, pour ménager les API)
  useEffect(() => {
    if (!entries) return;
    let cancelled = false;
    (async () => {
      const watched = await listAllWatched().catch(() => null);
      if (!watched) return;
      for (const e of entries.filter((x) => x.status === "watching")) {
        try {
          const d = await detailCached(e.kind, e.external_id);
          const next = nextUp(d.episodes, watched.get(`${e.kind}-${e.external_id}`) ?? new Set());
          const label = next ? `Next: ${episodeLabel(e.kind, next)}` : "Up to date";
          if (!cancelled) setNextLabels((prev) => ({ ...prev, [`${e.kind}-${e.external_id}`]: label }));
        } catch {
          /* on ignore : le titre s'affiche simplement sans prochain épisode */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entries]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!entries) return <p className="loading" role="status">Loading…</p>;
  if (entries.length === 0) return <p className="empty">Your list is empty. Search for a show or an anime and set a status.</p>;

  return (
    <>
      {STATUS_ORDER.map((status) => {
        const group = entries.filter((e) => e.status === status);
        if (group.length === 0) return null;
        return (
          <section key={status}>
            <h2>
              {STATUS_LABELS[status]} <small>({group.length})</small>
            </h2>
            <div className="grid">
              {group.map((e) => (
                <MediaCard
                  key={e.id}
                  item={{ kind: e.kind, id: e.external_id, title: e.title, year: e.year ?? "", poster: e.poster }}
                  subtitle={
                    status === "watching" && nextLabels[`${e.kind}-${e.external_id}`]
                      ? nextLabels[`${e.kind}-${e.external_id}`]
                      : e.rating
                        ? `★ ${e.rating}/10`
                        : undefined
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
