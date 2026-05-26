//! Football Video Tool - backend Tauri

mod db;
mod export;
mod server;

use db::{Clip, Match};
use export::ExportClip;
use rusqlite::Connection;
use server::ServerState;
use std::sync::Mutex;
use tauri::Manager;

struct AppState {
    server_port: Mutex<Option<u16>>,
    server_state: ServerState,
    db: Mutex<Option<Connection>>,
}

// ─── Commandes vidéo ──────────────────────────────────────────────────────────

#[tauri::command]
fn register_video_file(
    path: String,
    state: tauri::State<'_, AppState>,
) -> Result<VideoUrl, String> {
    let port = state
        .server_port
        .lock()
        .map_err(|e| format!("lock poisoned: {}", e))?
        .ok_or("serveur HTTP non démarré")?;

    let path_buf = std::path::PathBuf::from(&path);
    if !path_buf.exists() {
        return Err(format!("fichier introuvable: {}", path));
    }

    let id = state.server_state.register(path_buf);
    let url = format!("http://127.0.0.1:{}/video/{}", port, id);
    Ok(VideoUrl { url, id })
}

#[derive(serde::Serialize)]
struct VideoUrl {
    url: String,
    id: String,
}

// ─── Commandes match ──────────────────────────────────────────────────────────

#[tauri::command]
fn upsert_match(m: Match, state: tauri::State<'_, AppState>) -> Result<(), String> {
    with_db(&state, |conn| db::upsert_match(conn, &m))
}

#[tauri::command]
fn get_all_matches(state: tauri::State<'_, AppState>) -> Result<Vec<Match>, String> {
    with_db(&state, |conn| db::get_all_matches(conn))
}

#[tauri::command]
fn delete_match(id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    with_db(&state, |conn| db::delete_match(conn, &id))
}

#[tauri::command]
fn update_match_duration(
    match_id: String,
    duration_ms: i64,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    with_db(&state, |conn| db::update_match_duration(conn, &match_id, duration_ms))
}

// ─── Commandes clips ──────────────────────────────────────────────────────────

#[tauri::command]
fn save_clip(clip: Clip, state: tauri::State<'_, AppState>) -> Result<(), String> {
    with_db(&state, |conn| db::save_clip(conn, &clip))
}

#[tauri::command]
fn delete_clip(id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    with_db(&state, |conn| db::delete_clip(conn, &id))
}

#[tauri::command]
fn get_clips_for_match(
    match_id: String,
    state: tauri::State<'_, AppState>,
) -> Result<Vec<Clip>, String> {
    with_db(&state, |conn| db::get_clips_for_match(conn, &match_id))
}

#[tauri::command]
fn search_clips(
    match_id: String,
    query: String,
    state: tauri::State<'_, AppState>,
) -> Result<Vec<Clip>, String> {
    with_db(&state, |conn| db::search_clips(conn, &match_id, &query))
}

// ─── Commande export ──────────────────────────────────────────────────────────

#[tauri::command]
async fn export_clips(
    app: tauri::AppHandle,
    source_path: String,
    match_id: String,
    clips: Vec<ExportClip>,
    output_dir: String,
) -> Result<export::ExportResult, String> {
    export::export_clips(app, source_path, match_id, clips, output_dir).await
}

/// Ouvre le dossier d'export dans le Finder / Explorateur.
#[tauri::command]
async fn reveal_in_finder(path: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

fn with_db<F, T>(state: &tauri::State<'_, AppState>, f: F) -> Result<T, String>
where
    F: FnOnce(&Connection) -> rusqlite::Result<T>,
{
    let guard = state
        .db
        .lock()
        .map_err(|e| format!("db lock poisoned: {}", e))?;
    let conn = guard.as_ref().ok_or("base de données non initialisée")?;
    f(conn).map_err(|e| format!("erreur SQLite: {}", e))
}

// ─── Setup ────────────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let server_state = ServerState::new();

    let app_state = AppState {
        server_port: Mutex::new(None),
        server_state: server_state.clone(),
        db: Mutex::new(None),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .manage(app_state)
        .setup(move |app| {
            // ── Init SQLite ──────────────────────────────────────────────────
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("impossible d'obtenir app_data_dir");
            std::fs::create_dir_all(&data_dir).expect("création app_data_dir");
            let db_path = data_dir.join("football_tool.db");

            let conn = db::open(&db_path).expect("ouverture SQLite");
            {
                let state = app.state::<AppState>();
                let mut guard = state.db.lock().expect("db lock");
                *guard = Some(conn);
            }

            // ── Serveur HTTP local ───────────────────────────────────────────
            let server_state = server_state.clone();
            let app_handle = app.handle().clone();

            tauri::async_runtime::spawn(async move {
                match server::start_server(server_state).await {
                    Ok(port) => {
                        let state = app_handle.state::<AppState>();
                        let _ = state.server_port.lock().ok().map(|mut guard| {
                            *guard = Some(port);
                        });
                    }
                    Err(e) => eprintln!("[setup] ERREUR démarrage serveur: {}", e),
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            register_video_file,
            upsert_match,
            get_all_matches,
            delete_match,
            update_match_duration,
            save_clip,
            delete_clip,
            get_clips_for_match,
            search_clips,
            export_clips,
            reveal_in_finder,
        ])
        .run(tauri::generate_context!())
        .expect("erreur lors du lancement de l'app Tauri");
}
