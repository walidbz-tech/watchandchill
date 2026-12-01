import type { Kind } from "../api";
import { supabase } from "./supabase";

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "😡"] as const;
export type Reaction = (typeof REACTIONS)[number];

const BUCKET = "comment-media";

export interface MediaComment {
  id: number;
  user_id: string;
  kind: Kind;
  external_id: number;
  season: number | null; // null avec episode : commentaire sur le titre entier
  episode: number | null;
  parent_id: number | null;
  author_name: string;
  body: string | null;
  image_path: string | null;
  audio_path: string | null;
  audio_seconds: number | null;
  deleted: boolean;
  created_at: string;
  updated_at: string;
  media_comment_reactions: { user_id: string; emoji: Reaction }[];
}

export interface Scope {
  season: number | null;
  episode: number | null;
}

export const sameScope = (c: Scope, s: Scope) => c.season === s.season && c.episode === s.episode;

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

// Tous les commentaires d'un titre (titre entier + épisodes), avec leurs réactions, en une seule requête
export async function listTitleComments(kind: Kind, externalId: number): Promise<MediaComment[]> {
  const { data, error } = await supabase
    .from("media_comments")
    .select("*, media_comment_reactions(user_id, emoji)")
    .eq("kind", kind)
    .eq("external_id", externalId)
    .order("created_at", { ascending: true })
    .limit(1000);
  check(error);
  return (data ?? []) as MediaComment[];
}

// Les fichiers sont privés : on obtient des liens temporaires (1 heure)
export async function signPaths(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  check(error);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export interface AudioDraft {
  blob: Blob;
  seconds: number;
}

export interface Draft {
  body: string;
  image: File | null;
  audio: AudioDraft | null;
}

const extFor = (mime: string) =>
  ({
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/aac": "aac", "audio/x-m4a": "m4a",
  })[mime] ?? "bin";

async function upload(userId: string, blob: Blob, mime: string): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.${extFor(mime)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: mime });
  check(error);
  return path;
}

// Grandes photos : réduites à 1600 px pour ne pas saturer le stockage. Les GIF restent intacts (animation).
export async function prepareImage(file: File): Promise<{ blob: Blob; mime: string }> {
  if (file.type === "image/gif" || !file.type.startsWith("image/")) return { blob: file, mime: file.type };
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) return { blob: file, mime: file.type };
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? { blob, mime: "image/jpeg" } : { blob: file, mime: file.type };
  } catch {
    return { blob: file, mime: file.type };
  }
}

export async function addComment(
  userId: string,
  kind: Kind,
  externalId: number,
  scope: Scope,
  parentId: number | null,
  draft: Draft,
): Promise<void> {
  let imagePath: string | null = null;
  let audioPath: string | null = null;
  if (draft.image) {
    const img = await prepareImage(draft.image);
    imagePath = await upload(userId, img.blob, img.mime);
  }
  if (draft.audio) {
    const mime = draft.audio.blob.type.split(";")[0] || "audio/webm";
    audioPath = await upload(userId, draft.audio.blob, mime);
  }
  const { error } = await supabase.from("media_comments").insert({
    kind,
    external_id: externalId,
    season: scope.season,
    episode: scope.episode,
    parent_id: parentId,
    body: draft.body.trim() || null,
    image_path: imagePath,
    audio_path: audioPath,
    audio_seconds: draft.audio ? Math.max(1, Math.round(draft.audio.seconds)) : null,
  });
  if (error) {
    // La ligne n'a pas été créée : on ne laisse pas de fichiers orphelins
    const orphans = [imagePath, audioPath].filter((p): p is string => !!p);
    if (orphans.length) await supabase.storage.from(BUCKET).remove(orphans);
    throw new Error(error.message);
  }
}

export async function editComment(id: number, body: string): Promise<void> {
  const { error } = await supabase.from("media_comments").update({ body: body.trim() || null }).eq("id", id);
  check(error);
}

// Sans réponse : suppression complète. Avec des réponses : le commentaire devient "removed" pour garder le fil.
export async function deleteComment(c: MediaComment, hasReplies: boolean): Promise<void> {
  const files = [c.image_path, c.audio_path].filter((p): p is string => !!p);
  if (files.length) await supabase.storage.from(BUCKET).remove(files);
  const q = hasReplies
    ? supabase.from("media_comments").update({ deleted: true }).eq("id", c.id)
    : supabase.from("media_comments").delete().eq("id", c.id);
  const { error } = await q;
  check(error);
}

// Comme sur Messenger : une seule réaction par personne ; en choisir une autre remplace, la même retire
export async function setReaction(commentId: number, userId: string, emoji: Reaction | null): Promise<void> {
  if (emoji === null) {
    const { error } = await supabase
      .from("media_comment_reactions")
      .delete()
      .eq("comment_id", commentId)
      .eq("user_id", userId);
    check(error);
    return;
  }
  const { error } = await supabase
    .from("media_comment_reactions")
    .upsert({ comment_id: commentId, user_id: userId, emoji }, { onConflict: "comment_id,user_id" });
  check(error);
}
