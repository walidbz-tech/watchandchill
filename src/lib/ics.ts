// Génération du fichier iCalendar (.ics). Aucun import de l'appli : ce module sert aussi à la fonction Cloudflare Pages /ics.
const pad = (n: number) => String(n).padStart(2, "0");

export interface EpisodeEvent {
  title: string; // "Show S1E3"
  description: string;
  url: string;
  uid: string;
  startUtc?: Date; // absent : événement sur la journée entière
  endUtc?: Date;
  date: string; // "2026-12-05"
}

// 20261205T203000Z
export const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

// "2026-12-05" -> "20261205"
export const dayStamp = (date: string) => date.replace(/-/g, "");

// Pas d'heure de diffusion : événement le soir, de 21h à 22h, sans fuseau (le calendrier utilise l'heure locale)
export const eveningStart = (date: string) => `${dayStamp(date)}T210000`;
export const eveningEnd = (date: string) => `${dayStamp(date)}T220000`;

export function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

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
      // Heure de diffusion inconnue : soirée de 21h à 22h, heure locale de l'appareil (pas de "Z" = heure flottante)
      lines.push(`DTSTART:${eveningStart(e.date)}`, `DTEND:${eveningEnd(e.date)}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    lines.push(`URL:${e.url}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

