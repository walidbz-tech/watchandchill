import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Item } from "../api";
import { useAuth } from "../lib/auth";
import {
  LibraryEntry,
  STATUS_LABELS,
  STATUS_ORDER,
  getEntry,
  removeEntry,
  setPrivate,
  setRating,
  setStatus,
} from "../lib/library";

export default function StatusPicker({ item }: { item: Item }) {
  const { session } = useAuth();
  const [entry, setEntry] = useState<LibraryEntry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    getEntry(item.kind, item.id).then(setEntry).catch((e: Error) => setError(e.message));
  }, [session, item.kind, item.id]);

  if (!session) {
    return (
      <p>
        <Link to="/login">Sign in</Link> to add this title to your list.
      </p>
    );
  }

  const run = (p: Promise<unknown>) => p.catch((e: Error) => setError(e.message));

  return (
    <div className="status-picker">
      <div className="status-buttons">
        {STATUS_ORDER.map((s) => (
          <button
            key={s}
            className={`btn ${entry?.status === s ? "primary" : ""}`}
            onClick={() => run(setStatus(item, s).then(setEntry))}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      {entry && (
        <div className="status-extra">
          <label>
            Your rating:{" "}
            <select
              className="rating-select"
              value={entry.rating ?? ""}
              onChange={(e) => {
                const value = e.target.value === "" ? null : Number(e.target.value);
                run(setRating(entry.id, value).then(() => setEntry({ ...entry, rating: value })));
              }}
            >
              <option value="">Not rated</option>
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 10
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={entry.is_private}
              onChange={(e) =>
                run(setPrivate(entry.id, e.target.checked).then(() => setEntry({ ...entry, is_private: e.target.checked })))
              }
            />{" "}
            Private (hidden from friends)
          </label>
          <button className="btn" onClick={() => run(removeEntry(entry.id).then(() => setEntry(null)))}>
            Remove from my list
          </button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
