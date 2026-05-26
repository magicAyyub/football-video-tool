//! Module d'export FFmpeg.
//!
//! Stratégie de localisation de FFmpeg :
//! 1. En production : sidecar bundlé dans le .app
//! 2. En dev (debug) : `which ffmpeg` sur le système
//!
//! L'export émet des events Tauri vers le frontend pour la progression :
//!   "export://progress" { clip_id, current, total, percent, label }
//!   "export://done"     { clip_id, path }
//!   "export://error"    { clip_id, message }
//!   "export://finished" { output_dir, metadata_path, total }

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

// ─── Types ────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportClip {
    pub id: String,
    pub label: String,
    pub notes: String,
    pub in_ms: i64,
    pub out_ms: i64,
}

#[derive(Debug, Serialize, Clone)]
struct ProgressEvent {
    clip_id: String,
    current: usize,
    total: usize,
    percent: f32,
    label: String,
}

#[derive(Debug, Serialize, Clone)]
struct DoneEvent {
    clip_id: String,
    path: String,
}

#[derive(Debug, Serialize, Clone)]
struct ErrorEvent {
    clip_id: String,
    message: String,
}

#[derive(Debug, Serialize, Clone)]
struct FinishedEvent {
    output_dir: String,
    metadata_path: String,
    total: usize,
    errors: usize,
}

#[derive(Debug, Serialize)]
pub struct ExportResult {
    pub output_dir: String,
    pub metadata_path: String,
    pub total: usize,
    pub errors: usize,
}

// ─── Résolution FFmpeg ────────────────────────────────────────────────────────

fn find_ffmpeg(app: &AppHandle) -> Result<PathBuf, String> {
    // En production : sidecar Tauri
    #[cfg(not(debug_assertions))]
    {
        use tauri::Manager;
        let resource_path = app
            .path()
            .resource_dir()
            .map_err(|e| format!("resource_dir: {}", e))?;
        // Tauri place les sidecars dans resources/
        let sidecar = resource_path.join("ffmpeg");
        if sidecar.exists() {
            return Ok(sidecar);
        }
        // Fallback avec extension .exe sur Windows
        let sidecar_exe = resource_path.join("ffmpeg.exe");
        if sidecar_exe.exists() {
            return Ok(sidecar_exe);
        }
    }

    // En dev OU si le sidecar n'est pas trouvé : FFmpeg système
    let _ = app; // évite unused warning en debug
    let output = std::process::Command::new("which")
        .arg("ffmpeg")
        .output()
        .or_else(|_| {
            // Windows : `where ffmpeg`
            std::process::Command::new("where").arg("ffmpeg").output()
        })
        .map_err(|e| format!("impossible de localiser ffmpeg: {}", e))?;

    if output.status.success() {
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        return Ok(PathBuf::from(path));
    }

    Err("FFmpeg introuvable. Installez-le ou bundlez-le avec l'application.".to_string())
}

// ─── Slugification du label ───────────────────────────────────────────────────

fn slugify(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            'a'..='z' | '0'..='9' => c,
            'A'..='Z' => c.to_ascii_lowercase(),
            ' ' | '-' | '_' => '_',
            // Translittération basique des accents courants
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'à' | 'â' => 'a',
            'ù' | 'û' => 'u',
            'î' | 'ï' => 'i',
            'ô' => 'o',
            'ç' => 'c',
            _ => '_',
        })
        .collect::<String>()
        // Collapse des underscores multiples
        .split('_')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("_")
}

// ─── Commande principale ──────────────────────────────────────────────────────

/// Exporte une liste de clips depuis une vidéo source via FFmpeg.
/// Émet des events de progression vers le frontend.
pub async fn export_clips(
    app: AppHandle,
    source_path: String,
    match_id: String,
    clips: Vec<ExportClip>,
    output_base_dir: String,
) -> Result<ExportResult, String> {
    let ffmpeg = find_ffmpeg(&app)?;
    let total = clips.len();
    let mut errors = 0usize;

    // Dossier de sortie : output_base_dir/{match_id}/
    let output_dir = PathBuf::from(&output_base_dir).join(&match_id);
    tokio::fs::create_dir_all(&output_dir)
        .await
        .map_err(|e| format!("impossible de créer le dossier de sortie: {}", e))?;

    let mut metadata_clips: Vec<serde_json::Value> = Vec::new();

    for (idx, clip) in clips.iter().enumerate() {
        let current = idx + 1;
        let label_slug = slugify(&clip.label);
        let filename = format!("clip_{:03}_{}.mp4", current, label_slug);
        let out_path = output_dir.join(&filename);

        // Event de progression
        let _ = app.emit(
            "export://progress",
            ProgressEvent {
                clip_id: clip.id.clone(),
                current,
                total,
                percent: (idx as f32 / total as f32) * 100.0,
                label: clip.label.clone(),
            },
        );

        // Conversion ms → secondes avec précision
        let start_sec = clip.in_ms as f64 / 1000.0;
        let duration_sec = (clip.out_ms - clip.in_ms) as f64 / 1000.0;

        // Commande FFmpeg :
        // -ss avant -i = seek rapide (input seeking, précis avec -avoid_negative_ts)
        // -c:v libx264 -crf 18 = re-encode léger haute qualité
        // -g 25 = keyframe tous les 25 frames (seek précis dans les clips exportés)
        // -c:a aac -b:a 192k = audio AAC
        // -movflags +faststart = MP4 streamable
        let result = run_ffmpeg(
            &ffmpeg,
            &source_path,
            start_sec,
            duration_sec,
            &out_path,
        )
        .await;

        match result {
            Ok(()) => {
                let _ = app.emit(
                    "export://done",
                    DoneEvent {
                        clip_id: clip.id.clone(),
                        path: out_path.to_string_lossy().to_string(),
                    },
                );

                metadata_clips.push(serde_json::json!({
                    "id": clip.id,
                    "index": current,
                    "label": clip.label,
                    "notes": clip.notes,
                    "in_ms": clip.in_ms,
                    "out_ms": clip.out_ms,
                    "duration_ms": clip.out_ms - clip.in_ms,
                    "filename": filename,
                }));
            }
            Err(e) => {
                errors += 1;
                let _ = app.emit(
                    "export://error",
                    ErrorEvent {
                        clip_id: clip.id.clone(),
                        message: e.clone(),
                    },
                );
                eprintln!("[export] erreur clip {}: {}", clip.label, e);
            }
        }
    }

    // Génère clips_metadata.json
    let metadata = serde_json::json!({
        "match_id": match_id,
        "source": source_path,
        "exported_at": chrono::Utc::now().to_rfc3339(),
        "total_clips": total,
        "clips": metadata_clips,
    });

    let metadata_path = output_dir.join("clips_metadata.json");
    tokio::fs::write(
        &metadata_path,
        serde_json::to_string_pretty(&metadata).unwrap_or_default(),
    )
    .await
    .map_err(|e| format!("impossible d'écrire le metadata: {}", e))?;

    let result = ExportResult {
        output_dir: output_dir.to_string_lossy().to_string(),
        metadata_path: metadata_path.to_string_lossy().to_string(),
        total,
        errors,
    };

    let _ = app.emit(
        "export://finished",
        FinishedEvent {
            output_dir: result.output_dir.clone(),
            metadata_path: result.metadata_path.clone(),
            total,
            errors,
        },
    );

    Ok(result)
}

async fn run_ffmpeg(
    ffmpeg: &Path,
    source: &str,
    start_sec: f64,
    duration_sec: f64,
    output: &Path,
) -> Result<(), String> {
    let mut child = Command::new(ffmpeg)
        .args([
            "-y",                           // overwrite sans demander
            "-ss", &format!("{:.3}", start_sec),
            "-i", source,
            "-t",  &format!("{:.3}", duration_sec),
            "-c:v", "libx264",
            "-crf", "18",
            "-preset", "fast",
            "-g", "25",
            "-avoid_negative_ts", "make_zero",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            &output.to_string_lossy(),
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("impossible de lancer ffmpeg: {}", e))?;

    // Lit stderr de FFmpeg pour détecter les erreurs (FFmpeg log sur stderr)
    let stderr = child.stderr.take().unwrap();
    let mut lines = BufReader::new(stderr).lines();
    let mut last_error = String::new();

    while let Ok(Some(line)) = lines.next_line().await {
        if line.contains("Error") || line.contains("Invalid") || line.contains("No such") {
            last_error = line;
        }
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("erreur attente ffmpeg: {}", e))?;

    if status.success() {
        Ok(())
    } else {
        Err(if last_error.is_empty() {
            format!("ffmpeg a échoué (code {:?})", status.code())
        } else {
            last_error
        })
    }
}
