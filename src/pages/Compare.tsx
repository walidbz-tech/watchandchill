import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import MediaCard from "../components/MediaCard";
import { useAuth } from "../lib/auth";
import { formatDuration } from "../lib/format";
import { LibraryEntry, STATUS_LABELS, listLibrary } from "../lib/library";
import { FriendStats, Profile, friendStats, getProfile, listLibraryOf } from "../lib/social";

interface Data {
  friend: Profile | null;
  mine: FriendStats;
  theirs: FriendStats;
  myLibrary: LibraryEntry[];
  theirLibrary: LibraryEntry[];
}

const rating = (e: LibraryEntry) => (e.rating ? `★ ${e.rating}` : "not rated");

export default function Compare() {
  const { id = "" } = useParams();
  const { session, loading } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    Promise.all([
      getProfile(id),
      friendStats(session.user.id),
      friendStats(id),
      listLibrary(),
      listLibraryOf(id),
    ])
      .then(([friend, mine, theirs, myLibrary, theirLibrary]) =>
        setData({ friend, mine, theirs, myLibrary, theirLibrary }),
      )
      .catch((e: Error) =>
        setError(e.message.includes("not_friends") ? "You are not friends with this user." : e.message),
      );
  }, [session, id]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="loading" role="status">Loading…</p>;

  const name = data.friend?.username ?? "Friend";
  const mineByKey = new Map(data.myLibrary.map((e) => [`${e.kind}-${e.external_id}`, e]));
  const shared = data.theirLibrary
    .filter((e) => mineByKey.has(`${e.kind}-${e.external_id}`))
    .map((e) => ({ theirs: e, mine: mineByKey.get(`${e.kind}-${e.external_id}`) as LibraryEntry }));

  const rows: { label: string; mine: string; theirs: string }[] = [
    { label: "Time watched", mine: formatDuration(data.mine.minutes), theirs: formatDuration(data.theirs.minutes) },
    { label: "Episodes watched", mine: String(data.mine.episodes), theirs: String(data.theirs.episodes) },
    { label: "Titles in list", mine: String(data.mine.titles), theirs: String(data.theirs.titles) },
    { label: "Completed", mine: String(data.mine.completed), theirs: String(data.theirs.completed) },
    {
      label: "Average rating",
      mine: data.mine.avg_rating ? data.mine.avg_rating.toFixed(1) : "–",
      theirs: data.theirs.avg_rating ? data.theirs.avg_rating.toFixed(1) : "–",
    },
  ];

  return (
    <>
      <p>
        <Link to="/friends">← Friends</Link>
      </p>
      <h1>You vs {name}</h1>
      <p className="meta">Only titles that {name} has not marked as private are counted.</p>

      <table className="compare-table">
        <thead>
          <tr>
            <th></th>
            <th>You</th>
            <th>{name}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{r.mine}</td>
              <td>{r.theirs}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Shared titles</h2>
      {shared.length === 0 ? (
        <p className="empty">You don't have any title in common yet.</p>
      ) : (
        <ul className="shared-list">
          {shared.map(({ mine, theirs }) => (
            <li key={`${theirs.kind}-${theirs.external_id}`}>
              <Link to={`/${theirs.kind}/${theirs.external_id}`}>{theirs.title}</Link>
              <span className="meta">
                You: {STATUS_LABELS[mine.status]}, {rating(mine)} · {name}: {STATUS_LABELS[theirs.status]},{" "}
                {rating(theirs)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2>{name}'s list</h2>
      {data.theirLibrary.length === 0 ? (
        <p className="empty">Nothing to show yet.</p>
      ) : (
        <div className="grid">
          {data.theirLibrary.map((e) => (
            <MediaCard
              key={e.id}
              item={{ kind: e.kind, id: e.external_id, title: e.title, year: e.year ?? "", poster: e.poster }}
              subtitle={`${STATUS_LABELS[e.status]}${e.rating ? ` · ★ ${e.rating}/10` : ""}`}
            />
          ))}
        </div>
      )}
    </>
  );
}
