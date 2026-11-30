import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Kind, detailCached } from "../api";
import { useAuth } from "../lib/auth";
import { listAllWatched } from "../lib/episodes";
import { LibraryEntry, STATUS_LABELS, STATUS_ORDER, listLibrary, setRuntime } from "../lib/library";

// Durée par défaut d'un épisode, tant que la vraie durée n'est pas connue
const DEFAULT_RUNTIME: Record<Kind, number> = { tv: 40, anime: 24 };

export function formatDuration(totalMinutes: number): string {
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = Math.round(totalMinutes % 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function Stats() {
  const { session, loading } = useAuth();
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [watched, setWatched] = useState<Map<string, Set<string>> | null>(null);
  const [runtimes, setRuntimes] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    Promise.all([listLibrary(), listAllWatched()])
      .then(([e, w]) => {
        setEntries(e);
        setWatched(w);
      })
      .catch((e: Error) => setError(e.message));
  }, [session]);

  // Complète les durées manquantes (titres ajoutés avant ce lot), un titre à la fois
  useEffect(() => {
    if (!entries || !watched) return;
    let cancelled = false;
    (async () => {
      for (const e of entries) {
        const key = `${e.kind}-${e.external_id}`;
        if (e.runtime_minutes != null || (watched.get(key)?.size ?? 0) === 0) continue;
        try {
          const d = await detailCached(e.kind, e.external_id);
          if (d.runtime && !cancelled) {
            setRuntimes((prev) => ({ ...prev, [key]: d.runtime as number }));
            setRuntime(e.id, d.runtime).catch(() => undefined);
          }
        } catch {
          /* on garde la durée par défaut */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entries, watched]);

  const stats = useMemo(() => {
    if (!entries || !watched) return null;
    let minutes = 0;
    let episodes = 0;
    let estimated = false;
    const byKind: Record<Kind, number> = { tv: 0, anime: 0 };
    for (const e of entries) {
      const key = `${e.kind}-${e.external_id}`;
      const count = watched.get(key)?.size ?? 0;
      if (count === 0) continue;
      const known = e.runtime_minutes ?? runtimes[key];
      if (known == null) estimated = true;
      const t = count * (known ?? DEFAULT_RUNTIME[e.kind]);
      minutes += t;
      episodes += count;
      byKind[e.kind] += t;
    }
    const rated = entries.filter((e) => e.rating != null);
    const average = rated.length ? rated.reduce((sum, e) => sum + (e.rating as number), 0) / rated.length : null;
    const top = [...rated].sort((a, b) => (b.rating as number) - (a.rating as number)).slice(0, 5);
    const perStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, entries.filter((e) => e.status === s).length]));
    return { minutes, episodes, estimated, byKind, average, ratedCount: rated.length, top, perStatus };
  }, [entries, watched, runtimes]);

  if (loading) return <p>Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error">{error}</p>;
  if (!stats || !entries) return <p>Loading…</p>;
  if (entries.length === 0) return <p>No stats yet. Add titles to your list and tick off some episodes.</p>;

  return (
    <>
      <h1>Your stats</h1>

      <div className="stat-cards">
        <div className="stat-card">
          <span className="stat-label">Time watched</span>
          <strong className="stat-value">{formatDuration(stats.minutes)}</strong>
          <span className="meta">
            Shows {formatDuration(stats.byKind.tv)} · Anime {formatDuration(stats.byKind.anime)}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Episodes watched</span>
          <strong className="stat-value">{stats.episodes}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Average rating</span>
          <strong className="stat-value">{stats.average ? stats.average.toFixed(1) : "–"}</strong>
          <span className="meta">{stats.ratedCount} rated</span>
        </div>
      </div>
      {stats.estimated && <p className="meta">Some episode durations are estimated and will be refined automatically.</p>}

      <h2>Your list</h2>
      <ul className="status-counts">
        {STATUS_ORDER.map((s) => (
          <li key={s}>
            {STATUS_LABELS[s]}: <strong>{stats.perStatus[s]}</strong>
          </li>
        ))}
      </ul>

      {stats.top.length > 0 && (
        <>
          <h2>Your top rated</h2>
          <ol className="top-list">
            {stats.top.map((e) => (
              <li key={e.id}>
                <Link to={`/${e.kind}/${e.external_id}`}>{e.title}</Link> <span className="meta">★ {e.rating}/10</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
