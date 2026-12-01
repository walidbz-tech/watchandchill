import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import ActivityCard from "../components/ActivityCard";
import { useAuth } from "../lib/auth";
import {
  ActivityRow,
  CommentRow,
  addComment,
  deleteComment,
  listActivity,
  listComments,
  listReactions,
  setLike,
} from "../lib/social";

export default function Feed() {
  const { session, loading } = useAuth();
  const myId = session?.user.id ?? "";
  const [items, setItems] = useState<ActivityRow[] | null>(null);
  const [likeCounts, setLikeCounts] = useState<Record<number, number>>({});
  const [myLikes, setMyLikes] = useState<Set<number>>(new Set());
  const [comments, setComments] = useState<Record<number, CommentRow[]>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    (async () => {
      try {
        const activity = await listActivity();
        const ids = activity.map((a) => a.id);
        const [reactions, allComments] = await Promise.all([listReactions(ids), listComments(ids)]);
        const counts: Record<number, number> = {};
        const mine = new Set<number>();
        for (const r of reactions) {
          counts[r.activity_id] = (counts[r.activity_id] ?? 0) + 1;
          if (r.user_id === session.user.id) mine.add(r.activity_id);
        }
        const grouped: Record<number, CommentRow[]> = {};
        for (const c of allComments) grouped[c.activity_id] = [...(grouped[c.activity_id] ?? []), c];
        setLikeCounts(counts);
        setMyLikes(mine);
        setComments(grouped);
        setItems(activity);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [session]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!items) return <p className="loading" role="status">Loading…</p>;

  // J'aime : affichage immédiat, annulé si la base refuse
  async function toggleLike(a: ActivityRow) {
    const wasLiked = myLikes.has(a.id);
    const apply = (liked: boolean) => {
      setMyLikes((prev) => {
        const next = new Set(prev);
        if (liked) next.add(a.id);
        else next.delete(a.id);
        return next;
      });
      setLikeCounts((prev) => ({ ...prev, [a.id]: Math.max(0, (prev[a.id] ?? 0) + (liked ? 1 : -1)) }));
    };
    apply(!wasLiked);
    try {
      await setLike(a.id, !wasLiked, myId);
    } catch (e) {
      apply(wasLiked);
      setError((e as Error).message);
    }
  }

  return (
    <>
      <h1>Activity</h1>
      <p className="meta">What you and your friends have been watching.</p>
      {items.length === 0 && (
        <p className="empty">Nothing here yet. Set a status or tick an episode, and add friends from the Friends page.</p>
      )}
      <div className="activity-list">
        {items.map((a) => (
          <ActivityCard
            key={a.id}
            activity={a}
            ownerName={a.user_id === myId ? "You" : (a.profiles?.username ?? "A friend")}
            likeCount={likeCounts[a.id] ?? 0}
            liked={myLikes.has(a.id)}
            comments={comments[a.id] ?? []}
            canDeleteComment={(c) => c.user_id === myId || a.user_id === myId}
            onToggleLike={() => toggleLike(a)}
            onAddComment={async (body) => {
              const c = await addComment(a.id, body);
              setComments((prev) => ({ ...prev, [a.id]: [...(prev[a.id] ?? []), c] }));
            }}
            onDeleteComment={(id) =>
              deleteComment(id)
                .then(() =>
                  setComments((prev) => ({ ...prev, [a.id]: (prev[a.id] ?? []).filter((c) => c.id !== id) })),
                )
                .catch((e: Error) => setError(e.message))
            }
          />
        ))}
      </div>
    </>
  );
}
