import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { acceptInvite, inviteInfo } from "../lib/social";

export const PENDING_INVITE_KEY = "pendingInvite";

type State =
  | { step: "loading" }
  | { step: "invalid" }
  | { step: "ready"; username: string | null; alreadyFriends: boolean }
  | { step: "done"; username: string | null };

export default function Invite() {
  const { code = "" } = useParams();
  const { session, loading } = useAuth();
  const [state, setState] = useState<State>({ step: "loading" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      // On garde le code : après la connexion par lien magique, l'application revient ici
      try {
        localStorage.setItem(PENDING_INVITE_KEY, code);
      } catch {
        /* stockage indisponible : l'ami devra rouvrir le lien après connexion */
      }
      return;
    }
    try {
      localStorage.removeItem(PENDING_INVITE_KEY);
    } catch {
      /* ignoré */
    }
    inviteInfo(code)
      .then((info) =>
        setState(
          info
            ? { step: "ready", username: info.username, alreadyFriends: info.already_friends }
            : { step: "invalid" },
        ),
      )
      .catch((e: Error) => setError(e.message));
  }, [loading, session, code]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (error) return <p className="error" role="alert">{error}</p>;

  async function accept() {
    setError(null);
    try {
      const username = await acceptInvite(code);
      setState({ step: "done", username });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (state.step === "loading") return <p className="loading" role="status">Loading…</p>;
  if (state.step === "invalid") {
    return (
      <div className="panel">
        <h2>Invite not valid</h2>
        <p>This link is invalid, has been replaced by a new one, or is your own link.</p>
        <Link to="/friends">Go to Friends</Link>
      </div>
    );
  }
  if (state.step === "done") {
    return (
      <div className="panel">
        <h2>You're now friends with {state.username ?? "your friend"}</h2>
        <p>Their activity will show up in your feed.</p>
        <Link to="/feed">Open the activity feed</Link>
      </div>
    );
  }
  const name = state.username ?? "Someone";
  return (
    <div className="panel">
      <h2>{name} invited you</h2>
      {state.alreadyFriends ? (
        <p>You're already friends with {name}.</p>
      ) : (
        <>
          <p>
            Becoming friends lets you see each other's activity and lists. Titles marked as private always stay
            hidden.
          </p>
          <button className="btn primary" onClick={accept}>
            Add friend
          </button>
        </>
      )}
    </div>
  );
}
