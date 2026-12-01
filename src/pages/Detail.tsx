import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Detail as DetailData, detailCached } from "../api";
import AddToCalendar from "../components/AddToCalendar";
import CommentThread from "../components/CommentThread";
import EpisodeList from "../components/EpisodeList";
import StatusPicker from "../components/StatusPicker";
import { useDiscussion } from "../lib/useDiscussion";

export default function Detail() {
  const { kind, id } = useParams();
  const [data, setData] = useState<DetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusRefresh, setStatusRefresh] = useState(0);
  const discussion = useDiscussion(kind === "anime" ? "anime" : "tv", Number(id));

  useEffect(() => {
    if (!id || (kind !== "tv" && kind !== "anime")) return;
    setData(null);
    setError(null);
    detailCached(kind, id)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [kind, id]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="loading" role="status">Loading…</p>;

  const item = { kind: data.kind, id: data.id, title: data.title, year: data.year, poster: data.poster, runtime: data.runtime };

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
          {data.episodeCount ? ` · ${data.episodeCount} episodes` : ""}
        </p>
        <p>{data.genres.join(" · ")}</p>
        {/* La clé force le rechargement du statut quand cocher un épisode passe le titre en "Watching" */}
        <StatusPicker key={statusRefresh} item={item} />
        <p>{data.synopsis || "No synopsis available."}</p>
        <AddToCalendar kind={data.kind} id={data.id} title={data.title} upcoming={data.upcoming} runtime={data.runtime ?? null} />
        <section className="discussion">
          <h2>Discussion</h2>
          <p className="meta">Comments from you and your friends about this {data.kind === "tv" ? "series" : "anime"}.</p>
          <CommentThread discussion={discussion} scope={{ season: null, episode: null }} placeholder={`What do you think of ${data.title}?`} />
        </section>
        <EpisodeList item={item} episodes={data.episodes} onChange={() => setStatusRefresh((n) => n + 1)} discussion={discussion} />
      </div>
    </div>
  );
}
