import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import MediaCard from "../components/MediaCard";
import { useAuth } from "../lib/auth";
import { LibraryEntry, STATUS_LABELS, STATUS_ORDER, listLibrary } from "../lib/library";

export default function Library() {
  const { session, loading } = useAuth();
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    listLibrary().then(setEntries).catch((e: Error) => setError(e.message));
  }, [session]);

  if (loading) return <p>Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error">{error}</p>;
  if (!entries) return <p>Loading…</p>;
  if (entries.length === 0) return <p>Your list is empty. Search for a show or an anime and set a status.</p>;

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
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
