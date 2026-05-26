//! Module base de données SQLite.
//!
//! Schéma :
//!   matches  — un match = un fichier vidéo importé
//!   clips    — intervalles annotés, rattachés à un match
//!
//! La DB est stockée dans le répertoire de données de l'app (AppData/Roaming
//! sur Windows, ~/Library/Application Support sur macOS, ~/.local/share sur
//! Linux), géré par Tauri via `app.path().app_data_dir()`.

use rusqlite::{params, Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use std::path::Path;

// ─── Modèles ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Match {
    pub id: String,
    pub file_path: String,
    pub file_name: String,
    pub duration_ms: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Clip {
    pub id: String,
    pub match_id: String,
    pub label: String,
    pub notes: String,
    pub in_ms: i64,
    pub out_ms: i64,
    pub created_at: i64,
}

// ─── Init ────────────────────────────────────────────────────────────────────

/// Ouvre (ou crée) la base de données et applique les migrations.
pub fn open(db_path: &Path) -> SqlResult<Connection> {
    let conn = Connection::open(db_path)?;

    // Performances : WAL mode + synchronous NORMAL suffisent pour notre usage
    conn.execute_batch("
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous  = NORMAL;
        PRAGMA foreign_keys = ON;
    ")?;

    migrate(&conn)?;
    Ok(conn)
}

fn migrate(conn: &Connection) -> SqlResult<()> {
    conn.execute_batch("
        CREATE TABLE IF NOT EXISTS matches (
            id          TEXT PRIMARY KEY,
            file_path   TEXT NOT NULL,
            file_name   TEXT NOT NULL,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            created_at  INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS clips (
            id         TEXT PRIMARY KEY,
            match_id   TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
            label      TEXT NOT NULL DEFAULT '',
            notes      TEXT NOT NULL DEFAULT '',
            in_ms      INTEGER NOT NULL,
            out_ms     INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_clips_match_id ON clips(match_id);
        CREATE INDEX IF NOT EXISTS idx_clips_label    ON clips(label COLLATE NOCASE);
    ")?;
    Ok(())
}

// ─── Matches ─────────────────────────────────────────────────────────────────

pub fn upsert_match(conn: &Connection, m: &Match) -> SqlResult<()> {
    conn.execute(
        "INSERT INTO matches (id, file_path, file_name, duration_ms, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET
             file_path   = excluded.file_path,
             file_name   = excluded.file_name,
             duration_ms = excluded.duration_ms",
        params![m.id, m.file_path, m.file_name, m.duration_ms, m.created_at],
    )?;
    Ok(())
}

pub fn get_all_matches(conn: &Connection) -> SqlResult<Vec<Match>> {
    let mut stmt = conn.prepare(
        "SELECT id, file_path, file_name, duration_ms, created_at
         FROM matches ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(Match {
            id: row.get(0)?,
            file_path: row.get(1)?,
            file_name: row.get(2)?,
            duration_ms: row.get(3)?,
            created_at: row.get(4)?,
        })
    })?;
    rows.collect()
}

pub fn delete_match(conn: &Connection, id: &str) -> SqlResult<()> {
    // Les clips associés sont supprimés en cascade (FK + ON DELETE CASCADE)
    conn.execute("DELETE FROM matches WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn update_match_duration(conn: &Connection, match_id: &str, duration_ms: i64) -> SqlResult<()> {
    conn.execute(
        "UPDATE matches SET duration_ms = ?1 WHERE id = ?2",
        params![duration_ms, match_id],
    )?;
    Ok(())
}

// ─── Clips ───────────────────────────────────────────────────────────────────

pub fn save_clip(conn: &Connection, clip: &Clip) -> SqlResult<()> {
    conn.execute(
        "INSERT INTO clips (id, match_id, label, notes, in_ms, out_ms, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET
             label = excluded.label,
             notes = excluded.notes,
             in_ms = excluded.in_ms,
             out_ms = excluded.out_ms",
        params![
            clip.id, clip.match_id, clip.label, clip.notes,
            clip.in_ms, clip.out_ms, clip.created_at
        ],
    )?;
    Ok(())
}

pub fn delete_clip(conn: &Connection, id: &str) -> SqlResult<()> {
    conn.execute("DELETE FROM clips WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn get_clips_for_match(conn: &Connection, match_id: &str) -> SqlResult<Vec<Clip>> {
    let mut stmt = conn.prepare(
        "SELECT id, match_id, label, notes, in_ms, out_ms, created_at
         FROM clips WHERE match_id = ?1 ORDER BY in_ms ASC",
    )?;
    let rows = stmt.query_map(params![match_id], |row| {
        Ok(Clip {
            id: row.get(0)?,
            match_id: row.get(1)?,
            label: row.get(2)?,
            notes: row.get(3)?,
            in_ms: row.get(4)?,
            out_ms: row.get(5)?,
            created_at: row.get(6)?,
        })
    })?;
    rows.collect()
}

/// Recherche dans les clips d'un match par label ou notes (insensible à la casse).
pub fn search_clips(conn: &Connection, match_id: &str, query: &str) -> SqlResult<Vec<Clip>> {
    let pattern = format!("%{}%", query);
    let mut stmt = conn.prepare(
        "SELECT id, match_id, label, notes, in_ms, out_ms, created_at
         FROM clips
         WHERE match_id = ?1
           AND (label LIKE ?2 OR notes LIKE ?2)
         ORDER BY in_ms ASC",
    )?;
    let rows = stmt.query_map(params![match_id, pattern], |row| {
        Ok(Clip {
            id: row.get(0)?,
            match_id: row.get(1)?,
            label: row.get(2)?,
            notes: row.get(3)?,
            in_ms: row.get(4)?,
            out_ms: row.get(5)?,
            created_at: row.get(6)?,
        })
    })?;
    rows.collect()
}
