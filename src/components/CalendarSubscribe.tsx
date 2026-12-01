import { useEffect, useState } from "react";
import { FeedLinks, getFeedLinks, rotateFeedLinks } from "../lib/calendarFeed";

// Abonnement : Google Agenda et Apple Calendrier vérifient le lien eux-mêmes et ajoutent les nouveaux épisodes.
export default function CalendarSubscribe() {
  const [links, setLinks] = useState<FeedLinks | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getFeedLinks().then(setLinks).catch((e: Error) => setError(e.message));
  }, []);

  async function copy() {
    if (!links) return;
    try {
      await navigator.clipboard.writeText(links.https);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Select the link and copy it by hand.");
    }
  }

  return (
    <details className="subscribe">
      <summary>Add to Google or Apple Calendar</summary>
      <p className="meta">
        Subscribe once and the next episodes of your "Watching" and "To watch" titles show up in your calendar. Your
        calendar app refreshes the list by itself, usually within a day.
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {!links && !error && <p className="loading" role="status">Loading…</p>}
      {links && (
        <>
          <div className="subscribe-actions">
            <a className="btn primary" href={links.google} target="_blank" rel="noreferrer">
              Add to Google Calendar
            </a>
            <a className="btn primary" href={links.webcal}>
              Add to Apple Calendar
            </a>
          </div>
          <div className="invite-box">
            <input className="search" readOnly aria-label="Calendar link" value={links.https} onFocus={(e) => e.target.select()} />
            <button className="btn" onClick={copy}>
              {copied ? "Copied!" : "Copy link"}
            </button>
          </div>
          <p className="meta">
            Anyone with this link can see which episodes you follow, so keep it to yourself.{" "}
            {confirmNew ? (
              <>
                The old link will stop working.{" "}
                <button
                  className="link"
                  onClick={() =>
                    rotateFeedLinks()
                      .then((l) => {
                        setLinks(l);
                        setConfirmNew(false);
                      })
                      .catch((e: Error) => setError(e.message))
                  }
                >
                  Confirm new link
                </button>{" "}
                <button className="link" onClick={() => setConfirmNew(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <button className="link" onClick={() => setConfirmNew(true)}>
                Create a new link
              </button>
            )}
          </p>
        </>
      )}
    </details>
  );
}
