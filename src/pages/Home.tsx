import { useEffect, useState } from "react";
import { Item, listAnime, searchTv, tvToday } from "../api";
import MediaCard from "../components/MediaCard";

export default function Home() {
  const [query, setQuery] = useState("");
  const [series, setSeries] = useState<Item[]>([]);
  const [animes, setAnimes] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Recherche avec délai (debounce). Sans texte : séries du jour + animes en tendance.
  useEffect(() => {
    const q = query.trim();
    setLoading(true);
    const t = setTimeout(async () => {
      const [tv, an] = await Promise.allSettled([q ? searchTv(q) : tvToday(), listAnime(q || undefined)]);
      setSeries(tv.status === "fulfilled" ? tv.value : []);
      setAnimes(an.status === "fulfilled" ? an.value : []);
      setError(tv.status === "rejected" && an.status === "rejected" ? "Impossible de contacter les API." : null);
      setLoading(false);
    }, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [query]);

  const searching = query.trim().length > 0;

  return (
    <>
      <input
        className="search"
        placeholder="Rechercher une série ou un anime…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      {loading && <p>Chargement…</p>}

      <h2>{searching ? "Séries" : "Séries diffusées aujourd'hui"}</h2>
      <div className="grid">{series.map((i) => <MediaCard key={`tv-${i.id}`} item={i} />)}</div>

      <h2>{searching ? "Animes" : "Animes en tendance"}</h2>
      <div className="grid">{animes.map((i) => <MediaCard key={`an-${i.id}`} item={i} />)}</div>
    </>
  );
}
