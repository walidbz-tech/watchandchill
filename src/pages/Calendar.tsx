import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Kind, detailCached, todayLocal } from "../api";
import CalendarSubscribe from "../components/CalendarSubscribe";
import { useAuth } from "../lib/auth";
import { episodeLabel } from "../lib/episodes";
import { listLibrary } from "../lib/library";

interface Row {
  key: string;
  kind: Kind;
  id: number;
  title: string;
  poster: string | null;
  date: string;
  time?: string;
  label: string;
  epName: string;
}

function dayLabel(date: string): string {
  if (date === todayLocal()) return "Today";
  if (date === new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA")) return "Tomorrow";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export default function Calendar() {
  const { session, loading } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      try {
        const entries = (await listLibrary()).filter((e) => e.status === "watching" || e.status === "planned");
        // Un titre à la fois, pour ménager les API
        for (const e of entries) {
          try {
            const d = await detailCached(e.kind, e.external_id);
            const found: Row[] = d.upcoming.map((u) => ({
              key: `${e.kind}-${e.external_id}-${u.season}-${u.number}`,
              kind: e.kind,
              id: e.external_id,
              title: e.title,
              poster: e.poster,
              date: u.date,
              time: u.time,
              label: episodeLabel(e.kind, u),
              epName: u.name,
            }));
            if (!cancelled && found.length > 0) setRows((prev) => [...prev, ...found]);
          } catch {
            /* un titre indisponible ne bloque pas le reste */
          }
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error" role="alert">{error}</p>;

  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
  const days = [...new Set(sorted.map((r) => r.date))];

  return (
    <>
      <h1>Upcoming episodes</h1>
      <p className="meta">From the shows and anime in "Watching" and "To watch".</p>
      <CalendarSubscribe />
      {!done && <p className="loading" role="status">Loading…</p>}
      {done && days.length === 0 && (
        <p className="empty">No upcoming episodes found. Add titles to your list to see their release dates here.</p>
      )}
      {days.map((day) => (
        <section key={day}>
          <h2>{dayLabel(day)}</h2>
          <ul className="cal-list">
            {sorted
              .filter((r) => r.date === day)
              .map((r) => (
                <li key={r.key}>
                  <Link to={`/${r.kind}/${r.id}`} className="cal-row">
                    {r.poster ? <img src={r.poster} alt="" loading="lazy" /> : <div className="cal-noimg" />}
                    <div>
                      <strong>{r.title}</strong>
                      <div className="meta">
                        {r.label} · {r.epName}
                        {r.time ? ` · ${r.time}` : ""}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
