import type { Kind, Upcoming } from "../api";
import { episodeLabel } from "./episodes";

const SITE = typeof window === "undefined" ? "https://watchandchill.pages.dev" : window.location.origin;
const pad = (n: number) => String(n).padStart(2, "0");

// 20261205T203000Z
const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

// "2026-12-05" -> "20261205"
const dayStamp = (date: string) => date.replaceAll("-", "");

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export interface EpisodeEvent {
  title: string; // "Show S1E3"
  description: string;
  url: string;
  uid: string;
  startUtc?: Date; // absent : événement sur la journée entière
  endUtc?: Date;
  date: string;
}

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
      : `${dayStamp(e.date)}/${dayStamp(nextDay(e.date))}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates,
    details: `${e.description}\n${e.url}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// Lignes de 75 caractères maximum, comme l'exige la norme iCalendar
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  parts.push(rest);
  return parts.join("\r\n");
}

// Fichier .ics lu par Apple Calendrier (et aussi Outlook, Google Agenda sur Android...)
export function buildIcs(events: EpisodeEvent[]): string {
  const stamp = utcStamp(new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//watchAndChill//Episodes//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${stamp}`);
    if (e.startUtc && e.endUtc) {
      lines.push(`DTSTART:${utcStamp(e.startUtc)}`, `DTEND:${utcStamp(e.endUtc)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dayStamp(e.date)}`, `DTEND;VALUE=DATE:${dayStamp(nextDay(e.date))}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    lines.push(`URL:${e.url}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// Sur iPhone et iPad, ouvrir le fichier affiche directement "Ajouter à Calendrier" ;
// ailleurs on le télécharge et l'app Calendrier s'ouvre dessus.
export function openIcs(events: EpisodeEvent[], filename: string): void {
  const blob = new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  if (isIos()) {
    window.location.assign(url);
  } else {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
