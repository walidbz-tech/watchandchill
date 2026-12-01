import type { Kind, Upcoming } from "../api";
import { episodeLabel } from "../lib/episodes";
import { googleUrl, openIcs, toEvent } from "../lib/calendarLinks";

interface Props {
  kind: Kind;
  id: number;
  title: string;
  upcoming: Upcoming[];
  runtime: number | null;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="3" fill="#fff" />
      <path d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2H3z" fill="#4285f4" />
      <rect x="3" y="9" width="4" height="12" rx="0" fill="#34a853" opacity=".9" />
      <rect x="17" y="9" width="4" height="12" fill="#fbbc04" opacity=".9" />
      <path d="M3 18h18v0a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#ea4335" />
      <rect x="7" y="9" width="10" height="9" fill="#fff" />
      <path d="M9.4 15.2c.3.5.8.8 1.4.8.8 0 1.3-.5 1.3-1.1 0-.7-.5-1.1-1.3-1.1h-.4v-.8h.4c.6 0 1-.3 1-.9 0-.5-.4-.8-1-.8-.5 0-.9.2-1.1.6l-.7-.5c.4-.7 1-1 1.8-1 1 0 1.8.6 1.8 1.6 0 .6-.3 1-.8 1.2.6.2 1 .7 1 1.4 0 1-.9 1.8-2.1 1.8-.9 0-1.6-.4-2-1.1z" fill="#4285f4" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

const month = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { month: "short" });
const day = (date: string) => new Date(`${date}T12:00:00`).getDate();
const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long" });

// Ajout direct des prochains épisodes de ce titre à Google Agenda ou Apple Calendrier
export default function AddToCalendar({ kind, id, title, upcoming, runtime }: Props) {
  if (upcoming.length === 0) {
    return (
      <section className="addcal">
        <h2>Add to your calendar</h2>
        <p className="meta">No upcoming episodes to add yet.</p>
      </section>
    );
  }

  const events = upcoming.map((u) => toEvent(kind, id, title, u, runtime));
  const file = `${title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "episodes"}.ics`;

  return (
    <section className="addcal">
      <div className="addcal-head">
        <h2>Add to your calendar</h2>
        {events.length > 1 && (
          <button className="btn cal-apple" onClick={() => openIcs(events, file)}>
            <AppleIcon /> Add all {events.length} to Apple Calendar
          </button>
        )}
      </div>
      <ul className="addcal-list">
        {upcoming.map((u, i) => (
          <li key={`${u.season}-${u.number}`} className="addcal-row">
            <div className="addcal-date" aria-hidden="true">
              <strong>{day(u.date)}</strong>
              <span>{month(u.date)}</span>
            </div>
            <div className="addcal-info">
              <strong>{episodeLabel(kind, u)}</strong>
              <span className="meta">
                {u.name} · {weekday(u.date)}
              </span>
            </div>
            <div className="addcal-buttons">
              <a
                className="btn cal-google"
                href={googleUrl(events[i])}
                target="_blank"
                rel="noreferrer"
                aria-label={`Add ${episodeLabel(kind, u)} to Google Calendar`}
              >
                <GoogleIcon /> Google
              </a>
              <button
                className="btn cal-apple"
                onClick={() => openIcs([events[i]], file)}
                aria-label={`Add ${episodeLabel(kind, u)} to Apple Calendar`}
              >
                <AppleIcon /> Apple
              </button>
            </div>
          </li>
        ))}
      </ul>
      {upcoming.length > 1 && (
        <p className="meta">Google Calendar adds one episode at a time. Apple Calendar can add them all at once.</p>
      )}
    </section>
  );
}
