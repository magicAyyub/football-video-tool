//! Football Video Tool - backend Tauri
//!
//! On démarre un serveur HTTP local (axum) au lancement, et on expose
//! une commande `register_video_file` qui enregistre un path local et
//! retourne une URL http://127.0.0.1:PORT/video/ID utilisable par
//! la balise <video> du frontend.

mod server;

use server::ServerState;
use std::sync::Mutex;
use tauri::Manager;

/// État de l'app : le port du serveur HTTP local + l'état partagé du serveur.
struct AppState {
    server_port: Mutex<Option<u16>>,
    server_state: ServerState,
}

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
    println!("[register_video_file] {} -> {}", path, url);

    Ok(VideoUrl { url, id })
}

#[derive(serde::Serialize)]
struct VideoUrl {
    url: String,
    id: String,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let server_state = ServerState::new();

    let app_state = AppState {
        server_port: Mutex::new(None),
        server_state: server_state.clone(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(app_state)
        .setup(move |app| {
            let server_state = server_state.clone();
            let app_handle = app.handle().clone();

            // Démarre le serveur HTTP local de manière asynchrone
            tauri::async_runtime::spawn(async move {
                match server::start_server(server_state).await {
                    Ok(port) => {
                        println!("[setup] serveur HTTP local prêt sur port {}", port);
                        let state = app_handle.state::<AppState>();
                        if let Ok(mut guard) = state.server_port.lock() {
                            *guard = Some(port);
                        };
                    }
                    Err(e) => {
                        eprintln!("[setup] ERREUR démarrage serveur: {}", e);
                    }
                }
            });

            #[cfg(debug_assertions)]
            {
                eprintln!("[football-video-tool] démarrage en mode dev");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![register_video_file])
        .run(tauri::generate_context!())
        .expect("erreur lors du lancement de l'app Tauri");
}
