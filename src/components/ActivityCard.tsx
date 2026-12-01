import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { activityPhrase, timeAgo } from "../lib/activityText";
import type { ActivityRow, CommentRow } from "../lib/social";

interface Props {
  activity: ActivityRow;
  ownerName: string; // "You" ou le nom de l'ami
  likeCount: number;
  liked: boolean;
  comments: CommentRow[];
  canDeleteComment: (c: CommentRow) => boolean;
  onToggleLike: () => void;
  onAddComment: (body: string) => Promise<void>;
  onDeleteComment: (commentId: number) => void;
}

// Composant d'affichage : toute la logique (base de données) est dans la page qui l'utilise.
export default function ActivityCard(props: Props) {
  const { activity: a, ownerName, likeCount, liked, comments } = props;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phrase = activityPhrase(a);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      await props.onAddComment(body);
      setText("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="activity">
      <Link to={`/${a.kind}/${a.external_id}`} className="activity-poster">
        {a.poster ? <img src={a.poster} alt="" loading="lazy" /> : <div className="cal-noimg" />}
      </Link>
      <div className="activity-body">
        <p>
          <strong>{ownerName}</strong> {phrase.before} <Link to={`/${a.kind}/${a.external_id}`}>{a.title}</Link>{" "}
          {phrase.after}
        </p>
        <p className="meta">{timeAgo(a.updated_at)}</p>

        <div className="activity-actions">
          <button className={`btn ${liked ? "primary" : ""}`} aria-pressed={liked} onClick={props.onToggleLike}>
            ♥ {likeCount}
          </button>
          <button className="btn" onClick={() => setOpen((o) => !o)}>
            Comments ({comments.length})
          </button>
        </div>

        {open && (
          <div className="comments">
            <ul>
              {comments.map((c) => (
                <li key={c.id}>
                  <strong>{c.author_name}</strong> {c.body}{" "}
                  <span className="meta">{timeAgo(c.created_at)}</span>
                  {props.canDeleteComment(c) && (
                    <button className="link" onClick={() => props.onDeleteComment(c.id)}>
                      Delete
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <form onSubmit={submit} className="comment-form">
              <input
                className="search"
                placeholder="Write a comment…"
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button className="btn primary" disabled={busy || text.trim() === ""}>
                Post
              </button>
            </form>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        )}
      </div>
    </article>
  );
}
