//! Serveur HTTP local pour servir les fichiers vidéo au frontend.
//!
//! Pourquoi ? Sur macOS, le protocole `asset://` de Tauri ne fonctionne
//! pas avec la balise `<video>` HTML5 native (issue #7355, #5605, etc.).
//! La solution standard, utilisée par Cap, Spacedrive, etc., est de
//! lancer un mini serveur HTTP local qui sert les fichiers avec support
//! complet des byte-ranges (essentiel pour le seek vidéo).
//!
//! On utilise axum + tokio. Le serveur écoute sur 127.0.0.1 sur un port
//! choisi par l'OS au démarrage (port 0 = laisse l'OS attribuer). Le port
//! est ensuite stocké en state Tauri et accessible au frontend via une
//! commande.

use axum::{
    body::Body,
    extract::{Path as AxumPath, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use percent_encoding::percent_decode_str;
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{Arc, RwLock},
};
use tokio::{fs::File, io::{AsyncReadExt, AsyncSeekExt}};
use tokio_util::io::ReaderStream;

/// État partagé du serveur : mappe un ID court (UUID-like) vers le path absolu
/// du fichier vidéo. On évite ainsi d'exposer les paths dans les URLs.
#[derive(Clone, Default)]
pub struct ServerState {
    files: Arc<RwLock<HashMap<String, PathBuf>>>,
}

impl ServerState {
    pub fn new() -> Self {
        Self {
            files: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    /// Enregistre un fichier et retourne son ID public.
    pub fn register(&self, path: PathBuf) -> String {
        let id = format!("v{}", rand_id());
        self.files.write().unwrap().insert(id.clone(), path);
        id
    }

    /// Récupère le path d'un fichier à partir de son ID.
    pub fn get(&self, id: &str) -> Option<PathBuf> {
        self.files.read().unwrap().get(id).cloned()
    }
}

/// Génère un ID alphanumérique court (12 chars) pour identifier les fichiers.
/// Pas crypto, juste pour éviter les collisions.
fn rand_id() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    // Mix avec un nombre pseudo-aléatoire simple
    let mix = nanos.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    format!("{:x}", mix as u64).chars().take(12).collect()
}

/// Démarre le serveur HTTP local sur 127.0.0.1 avec un port automatique.
/// Retourne le port choisi par l'OS.
pub async fn start_server(state: ServerState) -> Result<u16, String> {
    let app = Router::new()
        .route("/video/:id", get(serve_video))
        .route("/health", get(|| async { "ok" }))
        .with_state(state);

    // Port 0 = OS attribue un port libre
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("erreur bind: {}", e))?;

    let port = listener
        .local_addr()
        .map_err(|e| format!("erreur local_addr: {}", e))?
        .port();

    println!("[server] HTTP local démarré sur 127.0.0.1:{}", port);

    // Spawn le serveur dans une tâche tokio
    tokio::spawn(async move {
        if let Err(e) = axum::serve(listener, app).await {
            eprintln!("[server] erreur serveur: {}", e);
        }
    });

    Ok(port)
}

/// Sert un fichier vidéo avec support des byte-ranges HTTP.
async fn serve_video(
    AxumPath(id): AxumPath<String>,
    State(state): State<ServerState>,
    headers: HeaderMap,
) -> Response {
    // Décode l'ID (au cas où, mais on ne devrait pas avoir d'encoding)
    let id = percent_decode_str(&id).decode_utf8_lossy().into_owned();

    let path = match state.get(&id) {
        Some(p) => p,
        None => {
            return (StatusCode::NOT_FOUND, "fichier inconnu").into_response();
        }
    };

    // Ouvre le fichier et lit ses métadonnées
    let mut file = match File::open(&path).await {
        Ok(f) => f,
        Err(e) => {
            eprintln!("[server] erreur ouverture {:?}: {}", path, e);
            return (StatusCode::NOT_FOUND, "fichier inaccessible").into_response();
        }
    };

    let metadata = match file.metadata().await {
        Ok(m) => m,
        Err(_) => return (StatusCode::INTERNAL_SERVER_ERROR, "erreur metadata").into_response(),
    };

    let file_size = metadata.len();
    let mime = guess_mime(&path);

    // Parse le header Range si présent
    let range = headers
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| parse_range(s, file_size));

    match range {
        Some((start, end)) => {
            // Réponse partielle 206
            let length = end - start + 1;

            if let Err(e) = file.seek(std::io::SeekFrom::Start(start)).await {
                eprintln!("[server] erreur seek: {}", e);
                return (StatusCode::INTERNAL_SERVER_ERROR, "erreur seek").into_response();
            }

            let stream = ReaderStream::with_capacity(file.take(length), 65536);
            let body = Body::from_stream(stream);

            let mut response = Response::builder()
                .status(StatusCode::PARTIAL_CONTENT)
                .header(header::CONTENT_TYPE, mime)
                .header(header::ACCEPT_RANGES, "bytes")
                .header(header::CONTENT_LENGTH, length.to_string())
                .header(
                    header::CONTENT_RANGE,
                    format!("bytes {}-{}/{}", start, end, file_size),
                )
                .header(header::CACHE_CONTROL, "no-cache")
                .body(body)
                .unwrap();

            // CORS pour permettre la lecture depuis la webview Tauri
            add_cors_headers(response.headers_mut());
            response
        }
        None => {
            // Réponse complète 200
            let stream = ReaderStream::with_capacity(file, 65536);
            let body = Body::from_stream(stream);

            let mut response = Response::builder()
                .status(StatusCode::OK)
                .header(header::CONTENT_TYPE, mime)
                .header(header::ACCEPT_RANGES, "bytes")
                .header(header::CONTENT_LENGTH, file_size.to_string())
                .header(header::CACHE_CONTROL, "no-cache")
                .body(body)
                .unwrap();

            add_cors_headers(response.headers_mut());
            response
        }
    }
}

/// Ajoute les headers CORS permissifs (le serveur n'écoute que sur localhost
/// donc c'est sans risque).
fn add_cors_headers(headers: &mut HeaderMap) {
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static("*"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        HeaderValue::from_static("GET, HEAD, OPTIONS"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        HeaderValue::from_static("range"),
    );
    headers.insert(
        header::ACCESS_CONTROL_EXPOSE_HEADERS,
        HeaderValue::from_static("content-range, content-length, accept-ranges"),
    );
}

/// Parse un header Range type "bytes=0-1023" ou "bytes=500-".
/// Retourne (start, end) inclusifs.
fn parse_range(value: &str, file_size: u64) -> Option<(u64, u64)> {
    let value = value.strip_prefix("bytes=")?;
    let (start_s, end_s) = value.split_once('-')?;
    let start: u64 = start_s.parse().ok()?;
    let end: u64 = if end_s.is_empty() {
        file_size.saturating_sub(1)
    } else {
        end_s.parse().ok()?
    };
    if start > end || end >= file_size {
        return None;
    }
    Some((start, end))
}

/// Devine le MIME type à partir de l'extension.
fn guess_mime(path: &PathBuf) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).map(|s| s.to_lowercase()) {
        Some(ref e) if e == "mp4" || e == "m4v" => "video/mp4",
        Some(ref e) if e == "mov" => "video/quicktime",
        Some(ref e) if e == "webm" => "video/webm",
        Some(ref e) if e == "mkv" => "video/x-matroska",
        Some(ref e) if e == "avi" => "video/x-msvideo",
        _ => "application/octet-stream",
    }
}
