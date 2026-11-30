import type { Kind } from "../api";
import type { LibraryEntry, Status } from "./library";
import { supabase } from "./supabase";

export interface Profile {
  id: string;
  username: string | null;
}

export interface Friend extends Profile {
  friendshipId: number;
}

export interface ActivityRow {
  id: number;
  user_id: string;
  type: "status" | "rating" | "episodes";
  kind: Kind;
  external_id: number;
  title: string;
  poster: string | null;
  status: Status | null;
  rating: number | null;
  season: number | null;
  episode: number | null;
  episode_count: number | null;
  created_at: string;
  updated_at: string;
  profiles: { username: string | null } | null;
}

export interface CommentRow {
  id: number;
  activity_id: number;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface FriendStats {
  minutes: number;
  episodes: number;
  titles: number;
  completed: number;
  avg_rating: number | null;
}

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/* ---------- Profil et invitations ---------- */

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("id, username").eq("id", userId).maybeSingle();
  check(error);
  return data as Profile | null;
}

export async function setUsername(userId: string, username: string): Promise<void> {
  const { error } = await supabase.from("profiles").update({ username }).eq("id", userId);
  if (error) {
    if (error.code === "23505") throw new Error("That username is already taken.");
    if (error.code === "23514") throw new Error("Use 3 to 20 letters, numbers or underscores.");
    throw new Error(error.message);
  }
}

export async function getMyInviteCode(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("invites").select("code").eq("user_id", userId).maybeSingle();
  check(error);
  return (data as { code: string } | null)?.code ?? null;
}

// Génère un nouveau lien : l'ancien cesse de fonctionner
export async function rotateInvite(): Promise<string> {
  const { data, error } = await supabase.rpc("rotate_invite");
  check(error);
  return data as string;
}

export async function inviteInfo(code: string): Promise<{ username: string | null; already_friends: boolean } | null> {
  const { data, error } = await supabase.rpc("get_invite_info", { p_code: code });
  check(error);
  const rows = (data ?? []) as { username: string | null; already_friends: boolean }[];
  return rows[0] ?? null;
}

export async function acceptInvite(code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("accept_invite", { p_code: code });
  check(error);
  return (data as string | null) ?? null;
}

/* ---------- Amis ---------- */

export async function listFriends(myId: string): Promise<Friend[]> {
  const { data, error } = await supabase.from("friendships").select("id, user_low, user_high");
  check(error);
  const rows = (data ?? []) as { id: number; user_low: string; user_high: string }[];
  const others = rows.map((r) => ({ friendshipId: r.id, id: r.user_low === myId ? r.user_high : r.user_low }));
  if (others.length === 0) return [];
  const profiles = await supabase
    .from("profiles")
    .select("id, username")
    .in(
      "id",
      others.map((o) => o.id),
    );
  check(profiles.error);
  const byId = new Map(((profiles.data ?? []) as Profile[]).map((p) => [p.id, p.username]));
  return others
    .map((o) => ({ ...o, username: byId.get(o.id) ?? null }))
    .sort((a, b) => (a.username ?? "").localeCompare(b.username ?? ""));
}

export async function removeFriend(friendshipId: number): Promise<void> {
  const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
  check(error);
}

export async function friendStats(userId: string): Promise<FriendStats> {
  const { data, error } = await supabase.rpc("friend_stats", { p_friend: userId });
  check(error);
  const row = ((data ?? []) as Record<string, unknown>[])[0] ?? {};
  return {
    minutes: Number(row.minutes ?? 0),
    episodes: Number(row.episodes ?? 0),
    titles: Number(row.titles ?? 0),
    completed: Number(row.completed ?? 0),
    avg_rating: row.avg_rating == null ? null : Number(row.avg_rating),
  };
}

// La base ne renvoie que les titres non privés d'un ami (règle d'accès côté serveur)
export async function listLibraryOf(userId: string): Promise<LibraryEntry[]> {
  const { data, error } = await supabase.from("library").select("*").eq("user_id", userId);
  check(error);
  return (data ?? []) as LibraryEntry[];
}

/* ---------- Fil d'activité, j'aime, commentaires ---------- */

export async function listActivity(limit = 50): Promise<ActivityRow[]> {
  const { data, error } = await supabase
    .from("activity")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(limit);
  check(error);
  const rows = (data ?? []) as Omit<ActivityRow, "profiles">[];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const names = new Map<string, string | null>();
  if (userIds.length > 0) {
    const res = await supabase.from("profiles").select("id, username").in("id", userIds);
    check(res.error);
    for (const p of (res.data ?? []) as Profile[]) names.set(p.id, p.username);
  }
  return rows.map((r) => ({ ...r, profiles: { username: names.get(r.user_id) ?? null } }));
}

export async function listReactions(activityIds: number[]): Promise<{ activity_id: number; user_id: string }[]> {
  if (activityIds.length === 0) return [];
  const { data, error } = await supabase.from("reactions").select("activity_id, user_id").in("activity_id", activityIds);
  check(error);
  return (data ?? []) as { activity_id: number; user_id: string }[];
}

export async function setLike(activityId: number, liked: boolean, myId: string): Promise<void> {
  if (liked) {
    const { error } = await supabase.from("reactions").insert({ activity_id: activityId });
    check(error);
  } else {
    const { error } = await supabase.from("reactions").delete().eq("activity_id", activityId).eq("user_id", myId);
    check(error);
  }
}

export async function listComments(activityIds: number[]): Promise<CommentRow[]> {
  if (activityIds.length === 0) return [];
  const { data, error } = await supabase
    .from("comments")
    .select("*")
    .in("activity_id", activityIds)
    .order("created_at", { ascending: true });
  check(error);
  return (data ?? []) as CommentRow[];
}

export async function addComment(activityId: number, body: string): Promise<CommentRow> {
  const { data, error } = await supabase
    .from("comments")
    .insert({ activity_id: activityId, body })
    .select()
    .single();
  check(error);
  return data as CommentRow;
}

export async function deleteComment(commentId: number): Promise<void> {
  const { error } = await supabase.from("comments").delete().eq("id", commentId);
  check(error);
}
