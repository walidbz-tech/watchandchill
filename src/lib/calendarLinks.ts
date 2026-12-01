import type { Kind, Upcoming } from "../api";
import { episodeLabel } from "./episodes";
import { eveningEnd, eveningStart, utcStamp, type EpisodeEvent } from "./ics";

const SITE = typeof window === "undefined" ? "https://watchandchill.pages.dev" : window.location.origin;

export type { EpisodeEvent };

export function toEvent(kind: Kind, id: number, showTitle: string, up: Upcoming, runtime: number | null): EpisodeEvent {
  const minutes = runtime ?? (kind === "anime" ? 24 : 40);
  const startUtc = up.start ? new Date(up.start) : undefined;
  return {
    title: `${showTitle} ${episodeLabel(kind, up)}`,
    description: up.name,
    url: `${SITE}/${kind}/${id}`,
    uid: `${kind}-${id}-s${up.season}e${up.number}@watchandchill`,
    startUtc,
    endUtc: startUtc ? new Date(startUtc.getTime() + minutes * 60_000) : undefined,
    date: up.date,
  };
}

// Google Agenda accepte un seul événement par lien : on ouvre un événement pré-rempli
export function googleUrl(e: EpisodeEvent): string {
  const dates =
    e.startUtc && e.endUtc
      ? `${utcStamp(e.startUtc)}/${utcStamp(e.endUtc)}`
      : `${eveningStart(e.date)}/${eveningEnd(e.date)}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates,
    details: `${e.description}\n${e.url}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// Lien vers /ics (fonction Cloudflare Pages) : une vraie adresse https qui répond en text/calendar.
// Sur iPhone, Safari affiche alors directement « Ajouter à Calendrier » ; sur Mac, Calendrier s'ouvre.
export function icsUrl(events: EpisodeEvent[]): string {
  const payload = events.map((e) => ({
    t: e.title,
    d: e.description,
    u: e.url,
    i: e.uid,
    s: e.startUtc?.toISOString(),
    e: e.endUtc?.toISOString(),
    day: e.date,
  }));
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `/ics?e=${b64}`;
}
