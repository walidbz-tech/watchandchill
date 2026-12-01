import { Link } from "react-router-dom";
import { Discussion } from "../lib/useDiscussion";
import { Draft, MediaComment, Scope, addComment, sameScope } from "../lib/mediaComments";
import CommentComposer from "./CommentComposer";
import CommentItem from "./CommentItem";

export const countInScope = (comments: MediaComment[], scope: Scope) =>
  comments.filter((c) => sameScope(c, scope) && !c.deleted).length;

interface Props {
  discussion: Discussion;
  scope: Scope; // { season: null, episode: null } = le titre entier
  placeholder?: string;
}

// Un fil de discussion : commentaires du titre (ou d'un épisode), réponses, réactions.
export default function CommentThread({ discussion: d, scope, placeholder }: Props) {
  if (!d.me) {
    return (
      <p className="meta">
        <Link to="/login">Sign in</Link> to read and write comments.
      </p>
    );
  }
  if (d.loading) return <p className="loading" role="status">Loading…</p>;
  if (d.error) return <p className="error" role="alert">{d.error}</p>;

  const inScope = d.comments.filter((c) => sameScope(c, scope));
  const top = inScope.filter((c) => c.parent_id === null);
  const repliesOf = (id: number) => inScope.filter((c) => c.parent_id === id);
  // Un commentaire retiré sans réponse disparaît ; avec réponses il reste pour garder le fil
  const visible = top.filter((c) => !c.deleted || repliesOf(c.id).length > 0);

  const post = (parentId: number | null) => async (draft: Draft) => {
    await addComment(d.me!, d.kind, d.externalId, scope, parentId, draft);
    await d.reload();
  };

  return (
    <div className="thread">
      <CommentComposer placeholder={placeholder ?? "Write a comment…"} onSubmit={post(null)} />
      {visible.length === 0 && <p className="empty">No comments yet. Share the first thought.</p>}
      <div className="comment-list">
        {[...visible].reverse().map((c) => (
          <CommentItem
            key={c.id}
            comment={c}
            replies={repliesOf(c.id)}
            me={d.me}
            urls={d.urls}
            onChanged={d.reload}
            onReply={(parent, draft) => post(parent.id)(draft)}
          />
        ))}
      </div>
    </div>
  );
}
