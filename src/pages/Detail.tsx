import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Detail as DetailData, animeDetail, tvDetail } from "../api";

export default function Detail() {
  const { kind, id } = useParams();
  const [data, setData] = useState<DetailData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || (kind !== "tv" && kind !== "anime")) return;
    setData(null);
    setError(null);
    (kind === "tv" ? tvDetail(id) : animeDetail(id)).then(setData).catch((e: Error) => setError(e.message));
  }, [kind, id]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Chargement…</p>;

  // Regroupe les épisodes par saison (séries uniquement)
  const bySeason = new Map<number, DetailData["episodes"]>();
  data.episodes.forEach((e) => bySeason.set(e.season, [...(bySeason.get(e.season) ?? []), e]));

  return (
    <div className="detail">
      {data.poster && <img src={data.poster} alt={data.title} />}
      <div>
        <h1>
          {data.title} <small>({data.year})</small>
        </h1>
        <p className="meta">
          {data.rating ? `★ ${data.rating.toFixed(1)} · ` : ""}
          {data.status}
          {data.episodeCount ? ` · ${data.episodeCount} épisodes` : ""}
        </p>
        <p>{data.genres.join(" · ")}</p>
        <p>{data.synopsis || "Pas de synopsis disponible."}</p>

        {[...bySeason.entries()].map(([season, eps]) => (
          <details key={season}>
            <summary>
              Saison {season} ({eps.length} épisodes)
            </summary>
            <ul>
              {eps.map((e) => (
                <li key={`${season}-${e.number}-${e.name}`}>
                  {e.number ?? "–"}. {e.name} <span className="meta">{e.airdate}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
        {/* Étape suivante : statut (à voir / en cours / terminé) + épisodes vus, via Supabase */}
      </div>
    </div>
  );
}
