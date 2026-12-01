import { useEffect, useState } from "react";
import { Kind } from "../api";
import MediaCard from "../components/MediaCard";
import { GENRES, PERIODS, Period, RankedItem, topRated } from "../lib/trending";

const KINDS: { id: Kind; label: string }[] = [
  { id: "tv", label: "Series" },
  { id: "anime", label: "Anime" },
];

export default function Trending() {
  const [kind, setKind] = useState<Kind>("tv");
  const [period, setPeriod] = useState<Period>("month");
  const [genre, setGenre] = useState<string | null>(null);
  const [items, setItems] = useState<RankedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    setError(null);
    topRated(kind, period, genre)
      .then((r) => !cancelled && setItems(r))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [kind, period, genre]);

  const periodLabel = PERIODS.find((p) => p.id === period)!.label.toLowerCase();

  return (
    <>
      <h1>Top rated</h1>
      <p className="meta">
        The best rated {kind === "tv" ? "series" : "anime"} that started {period === "all" ? "at any time" : period === "month" ? "in the last 30 days" : "in the last 12 months"}.
      </p>

      <div className="filters">
        <div className="segmented" role="group" aria-label="Type">
          {KINDS.map((k) => (
            <button
              key={k.id}
              aria-pressed={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setGenre(null); // les genres ne sont pas les mêmes pour les séries et les animes
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.id} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="chips" role="group" aria-label="Genre">
        <button className="chip" aria-pressed={genre === null} onClick={() => setGenre(null)}>
          All genres
        </button>
        {GENRES[kind].map((g) => (
          <button key={g} className="chip" aria-pressed={genre === g} onClick={() => setGenre(genre === g ? null : g)}>
            {g}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!items && !error && <p className="loading" role="status">Loading…</p>}
      {items && items.length === 0 && (
        <p className="empty">
          Nothing found {period === "all" ? "" : `for ${periodLabel}`}
          {genre ? ` in ${genre}` : ""}. Try another period or genre.
        </p>
      )}
      {items && items.length > 0 && (
        <div className="grid ranked">
          {items.map((i, index) => (
            <MediaCard key={`${i.kind}-${i.id}`} item={i} subtitle={`#${index + 1} · ★ ${i.score.toFixed(1)}`} />
          ))}
        </div>
      )}
    </>
  );
}
