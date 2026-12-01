import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import {
  Friend,
  Profile,
  getMyInviteCode,
  getProfile,
  listFriends,
  removeFriend,
  rotateInvite,
  setUsername,
} from "../lib/social";

export default function Friends() {
  const { session, loading } = useAuth();
  const myId = session?.user.id ?? "";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    Promise.all([getProfile(session.user.id), getMyInviteCode(session.user.id), listFriends(session.user.id)])
      .then(([p, c, f]) => {
        setProfile(p);
        setCode(c);
        setFriends(f);
        setReady(true);
      })
      .catch((e: Error) => setError(e.message));
  }, [session]);

  if (loading) return <p className="loading" role="status">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (!ready && !error) return <p className="loading" role="status">Loading…</p>;

  const run = (p: Promise<unknown>) => p.catch((e: Error) => setError(e.message));
  const inviteLink = code ? `${window.location.origin}/invite/${code}` : "";

  async function saveUsername(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const name = nameInput.trim();
    try {
      await setUsername(myId, name);
      setProfile({ id: myId, username: name });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Select the link and copy it by hand.");
    }
  }

  return (
    <>
      <h1>Friends</h1>
      {error && <p className="error" role="alert">{error}</p>}

      {!profile?.username ? (
        <form className="panel" onSubmit={saveUsername}>
          <h2>Choose a username</h2>
          <p>Your friends will see this name next to your activity.</p>
          <input
            className="search"
            placeholder="e.g. walid_92"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={20}
          />
          <button className="btn primary" disabled={nameInput.trim().length < 3}>
            Save username
          </button>
        </form>
      ) : (
        <p>
          Your username is <strong>{profile.username}</strong>.
        </p>
      )}

      <h2>Invite a friend</h2>
      <p className="meta">
        Send this link to someone. When they open it and accept, you become friends. Anyone with the link can add you,
        so share it only with people you trust.
      </p>
      {code && (
        <div className="invite-box">
          <input className="search" readOnly value={inviteLink} onFocus={(e) => e.target.select()} />
          <button className="btn primary" onClick={copy}>
            {copied ? "Copied!" : "Copy link"}
          </button>
          <button className="btn" onClick={() => run(rotateInvite().then(setCode))}>
            New link
          </button>
        </div>
      )}

      <h2>
        Your friends <small>({friends.length})</small>
      </h2>
      {friends.length === 0 && <p className="empty">No friends yet. Share your invite link to get started.</p>}
      <ul className="friend-list">
        {friends.map((f) => (
          <li key={f.id}>
            <Link to={`/friends/${f.id}`}>{f.username ?? "Friend"}</Link>
            {confirmId === f.friendshipId ? (
              <>
                <button
                  className="btn"
                  onClick={() =>
                    run(
                      removeFriend(f.friendshipId).then(() => {
                        setFriends((prev) => prev.filter((x) => x.friendshipId !== f.friendshipId));
                        setConfirmId(null);
                      }),
                    )
                  }
                >
                  Confirm remove
                </button>
                <button className="link" onClick={() => setConfirmId(null)}>
                  Cancel
                </button>
              </>
            ) : (
              <button className="link" onClick={() => setConfirmId(f.friendshipId)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
