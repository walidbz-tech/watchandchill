// Cloudflare Pages Function : GET /ics?e=<événements en base64url>
// Répond avec un vrai fichier text/calendar sur une adresse https, ce qui fait ouvrir Calendrier directement
// (feuille « Ajouter à Calendrier » sur iPhone) au lieu d'un simple téléchargement.
import { buildIcs, type EpisodeEvent } from "../src/lib/ics";

const MAX_EVENTS = 40;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function parse(raw: string): EpisodeEvent[] | null {
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const list = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_EVENTS) return null;
    const events: EpisodeEvent[] = [];
    for (const x of list) {
      const date = text(x?.day, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const start = x.s ? new Date(x.s) : undefined;
      const end = x.e ? new Date(x.e) : undefined;
      if ((start && isNaN(+start)) || (end && isNaN(+end))) return null;
      const url = text(x.u, 300);
      events.push({
        title: text(x.t, 200),
        description: text(x.d, 500),
        url: /^https?:\/\//.test(url) ? url : "",
        uid: text(x.i, 120) || crypto.randomUUID(),
        startUtc: start && end ? start : undefined,
        endUtc: start && end ? end : undefined,
        date,
      });
    }
    return events;
  } catch {
    return null;
  }
}

export const onRequestGet = ({ request }: { request: Request }): Response => {
  const events = parse(new URL(request.url).searchParams.get("e") ?? "");
  if (!events) return new Response("Invalid calendar link", { status: 400 });
  const name = events.length === 1 ? "episode" : "episodes";
  return new Response(buildIcs(events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${name}.ics"`,
      "Cache-Control": "no-store",
    },
  });
};
