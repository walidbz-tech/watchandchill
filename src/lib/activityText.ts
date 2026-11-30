import { episodeLabel } from "./episodes";
import type { ActivityRow } from "./social";

const STATUS_PHRASES = {
  planned: "wants to watch",
  watching: "started watching",
  completed: "finished",
  dropped: "dropped",
} as const;

// Phrase de l'activité : "<nom> {before} <titre> {after}"
export function activityPhrase(a: ActivityRow): { before: string; after: string } {
  if (a.type === "status") {
    return { before: a.status ? STATUS_PHRASES[a.status] : "updated", after: "" };
  }
  if (a.type === "rating") {
    return { before: "rated", after: `${a.rating ?? "?"}/10` };
  }
  const label = a.season != null && a.episode != null ? episodeLabel(a.kind, { season: a.season, number: a.episode }) : "";
  const count = a.episode_count ?? 1;
  if (count <= 1) return { before: `watched ${label} of`, after: "" };
  return { before: `watched ${count} episodes of`, after: label ? `(up to ${label})` : "" };
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
