import { useState } from "react";
import { timeAgo } from "../lib/activityText";
import { Draft, MediaComment, REACTIONS, Reaction, deleteComment, editComment, setReaction } from "../lib/mediaComments";
import CommentComposer from "./CommentComposer";

const REACTION_NAMES: Record<Reaction, string> = {
  "👍": "thumbs up", "❤️": "heart", "😂": "laughing", "😮": "surprised", "😢": "sad", "😡": "angry",
};

interface Props {
  comment: MediaComment;
  replies?: MediaComment[]; // absent pour une réponse (un seul niveau)
  me: string | null;
  urls: Record<string, string>;
  onChanged: () => Promise<void>;
  onReply?: (parent: MediaComment, draft: Draft) => Promise<void>;
}

export default function CommentItem({ comment: c, replies = [], me, urls, onChanged, onReply }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(c.body ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mine = me !== null && c.user_id === me;
  const myReaction = c.media_comment_reactions.find((r) => r.user_id === me)?.emoji ?? null;
  const counts = REACTIONS.map((e) => ({ emoji: e, n: c.media_comment_reactions.filter((r) => r.emoji === e).length })).filter((x) => x.n > 0);
  const total = counts.reduce((n, x) => n + x.n, 0);
  const edited = !c.deleted && new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 1500;

  const run = async (p: Promise<unknown>) => {
    setError(null);
    try {
      await p;
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const react = (emoji: Reaction) => {
    setPickerOpen(false);
    if (!me) return;
    return run(setReaction(c.id, me, myReaction === emoji ? null : emoji));
  };

  return (
    <div className={`comment ${mine ? "mine" : ""}`}>
      <div className="comment-head">
        <strong>{mine ? "You" : c.author_name}</strong>
        <span className="meta">
          {timeAgo(c.created_at)}
          {edited && " · edited"}
        </span>
      </div>

      {c.deleted ? (
        <p className="removed">This comment was removed.</p>
      ) : (
        <div className={`bubble ${total > 0 ? "has-reactions" : ""}`}>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(editComment(c.id, draft).then(() => setEditing(false)));
              }}
            >
              <textarea className="search" rows={2} maxLength={2000} value={draft} aria-label="Edit comment" onChange={(e) => setDraft(e.target.value)} />
              <div className="composer-actions">
                <span className="spacer" />
                <button type="button" className="link" onClick={() => { setEditing(false); setDraft(c.body ?? ""); }}>Cancel</button>
                <button className="btn primary" disabled={draft.trim() === "" && !c.image_path && !c.audio_path}>Save</button>
              </div>
            </form>
          ) : (
            <>
              {c.body && <p className="comment-text">{c.body}</p>}
              {c.image_path &&
                (urls[c.image_path] ? (
                  <a href={urls[c.image_path]} target="_blank" rel="noreferrer">
                    <img className="comment-image" src={urls[c.image_path]} alt="Attached image" loading="lazy" />
                  </a>
                ) : (
                  <p className="meta">Loading image…</p>
                ))}
              {c.audio_path &&
                (urls[c.audio_path] ? (
                  <audio className="comment-audio" controls preload="none" src={urls[c.audio_path]} aria-label="Voice message" />
                ) : (
                  <p className="meta">Loading voice message…</p>
                ))}
            </>
          )}
          {total > 0 && (
            <div className="reaction-chips" role="group" aria-label="Reactions">
              {counts.map(({ emoji, n }) => (
                <button key={emoji} className="chip-react" aria-pressed={myReaction === emoji} aria-label={`${REACTION_NAMES[emoji]} ${n}`} onClick={() => void react(emoji)}>
                  {emoji} {n}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!c.deleted && !editing && (
        <div className="comment-actions">
          {me && (
            <span className="react-wrap">
              <button className="link" aria-expanded={pickerOpen} onClick={() => setPickerOpen((o) => !o)}>
                {myReaction ? `Reacted ${myReaction}` : "React"}
              </button>
              {pickerOpen && (
                <span className="picker" role="group" aria-label="Pick a reaction">
                  {REACTIONS.map((e) => (
                    <button key={e} className={myReaction === e ? "on" : ""} aria-label={`React with ${REACTION_NAMES[e]}`} onClick={() => void react(e)}>
                      {e}
                    </button>
                  ))}
                </span>
              )}
            </span>
          )}
          {me && onReply && (
            <button className="link" onClick={() => setReplying((r) => !r)}>Reply</button>
          )}
          {mine && c.body !== null && (
            <button className="link" onClick={() => { setDraft(c.body ?? ""); setEditing(true); }}>Edit</button>
          )}
          {mine &&
            (confirmDelete ? (
              <>
                <span className="meta">{replies.length > 0 ? "Remove it? Replies stay." : "Delete it?"}</span>
                <button className="link danger" onClick={() => void run(deleteComment(c, replies.length > 0))}>Confirm</button>
                <button className="link" onClick={() => setConfirmDelete(false)}>Cancel</button>
              </>
            ) : (
              <button className="link" onClick={() => setConfirmDelete(true)}>Delete</button>
            ))}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {(replies.length > 0 || replying) && onReply && (
        <div className="replies">
          {replies.map((r) => (
            <CommentItem key={r.id} comment={r} me={me} urls={urls} onChanged={onChanged} />
          ))}
          {replying && (
            <CommentComposer
              autoFocus
              placeholder={`Reply to ${mine ? "yourself" : c.author_name}…`}
              submitLabel="Reply"
              onCancel={() => setReplying(false)}
              onSubmit={async (d) => {
                await onReply(c, d);
                setReplying(false);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
