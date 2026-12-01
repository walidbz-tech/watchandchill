import { supabase } from "./supabase";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jmdjdfbmpmphhbltnpdf.supabase.co";

export interface FeedLinks {
  https: string; // lien brut (copier / coller)
  webcal: string; // ouvre directement l'app Calendrier d'Apple
  google: string; // ouvre Google Agenda avec l'abonnement pré-rempli
}

function linksFor(token: string): FeedLinks {
  const https = `${SUPABASE_URL}/functions/v1/calendar-feed?t=${token}`;
  const webcal = https.replace(/^https:/, "webcal:");
  return { https, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}

export async function getFeedLinks(): Promise<FeedLinks> {
  const { data, error } = await supabase.rpc("get_calendar_token");
  if (error) throw new Error(error.message);
  return linksFor(data as string);
}

// Génère un nouveau lien : l'ancien abonnement cesse de se mettre à jour
export async function rotateFeedLinks(): Promise<FeedLinks> {
  const { data, error } = await supabase.rpc("rotate_calendar_token");
  if (error) throw new Error(error.message);
  return linksFor(data as string);
}
