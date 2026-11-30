import type { Item, Kind } from "../api";
import { supabase } from "./supabase";

export type Status = "planned" | "watching" | "completed" | "dropped";

export const STATUS_LABELS: Record<Status, string> = {
  planned: "To watch",
  watching: "Watching",
  completed: "Completed",
  dropped: "Dropped",
};

export const STATUS_ORDER: Status[] = ["watching", "planned", "completed", "dropped"];

export interface LibraryEntry {
  id: number;
  kind: Kind;
  external_id: number;
  title: string;
  poster: string | null;
  year: string | null;
  status: Status;
  is_private: boolean;
}

export async function getEntry(kind: Kind, externalId: number): Promise<LibraryEntry | null> {
  const { data, error } = await supabase
    .from("library")
    .select("*")
    .eq("kind", kind)
    .eq("external_id", externalId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as LibraryEntry | null;
}

export async function setStatus(item: Item, status: Status): Promise<LibraryEntry> {
  const { data, error } = await supabase
    .from("library")
    .upsert(
      {
        kind: item.kind,
        external_id: item.id,
        title: item.title,
        poster: item.poster,
        year: item.year,
        status,
      },
      { onConflict: "user_id,kind,external_id" },
    )
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as LibraryEntry;
}

export async function setPrivate(entryId: number, isPrivate: boolean): Promise<void> {
  const { error } = await supabase.from("library").update({ is_private: isPrivate }).eq("id", entryId);
  if (error) throw new Error(error.message);
}

export async function removeEntry(entryId: number): Promise<void> {
  const { error } = await supabase.from("library").delete().eq("id", entryId);
  if (error) throw new Error(error.message);
}

export async function listLibrary(): Promise<LibraryEntry[]> {
  const { data, error } = await supabase.from("library").select("*").order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data as LibraryEntry[];
}

// Quand on coche un épisode, le titre passe automatiquement en "Watching" s'il était "To watch" ou absent.
export async function ensureWatching(item: Item): Promise<void> {
  const existing = await getEntry(item.kind, item.id);
  if (existing && existing.status !== "planned") return;
  await setStatus(item, "watching");
}
