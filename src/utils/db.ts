/**
 * Couche d'accès à la base de données — appels typés vers les commandes Tauri.
 *
 * Tous les types miroirs des structs Rust (snake_case côté Rust,
 * camelCase côté TS — la sérialisation Tauri gère la conversion automatiquement
 * si on configure serde avec rename_all = "camelCase", sinon on garde snake_case).
 * On garde snake_case ici pour coller exactement à ce que Rust sérialise.
 */
import { invoke } from "@tauri-apps/api/core";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DbMatch {
  id: string;
  file_path: string;
  file_name: string;
  duration_ms: number;
  created_at: number;
}

export interface DbClip {
  id: string;
  match_id: string;
  label: string;
  notes: string;
  in_ms: number;
  out_ms: number;
  created_at: number;
}

// ─── Matches ─────────────────────────────────────────────────────────────────

export async function upsertMatch(m: DbMatch): Promise<void> {
  await invoke("upsert_match", { m });
}

export async function getAllMatches(): Promise<DbMatch[]> {
  return invoke("get_all_matches");
}

export async function deleteMatch(id: string): Promise<void> {
  await invoke("delete_match", { id });
}

export async function updateMatchDuration(
  matchId: string,
  durationMs: number
): Promise<void> {
  await invoke("update_match_duration", { matchId, durationMs });
}

// ─── Clips ───────────────────────────────────────────────────────────────────

export async function saveClip(clip: DbClip): Promise<void> {
  await invoke("save_clip", { clip });
}

export async function deleteClip(id: string): Promise<void> {
  await invoke("delete_clip", { id });
}

export async function getClipsForMatch(matchId: string): Promise<DbClip[]> {
  return invoke("get_clips_for_match", { matchId });
}

export async function searchClips(
  matchId: string,
  query: string
): Promise<DbClip[]> {
  return invoke("search_clips", { matchId, query });
}
