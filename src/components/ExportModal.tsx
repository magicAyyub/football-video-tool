/**
 * ExportModal — modale d'export FFmpeg.
 *
 * Deux modes :
 * - Export d'un clip unique (clipId fourni)
 * - Export de tous les clips du match
 *
 * Flux :
 * 1. Choix du dossier de sortie via dialog
 * 2. Lancement export via commande Tauri
 * 3. Écoute des events export://progress / done / error / finished
 * 4. Résumé final avec bouton "Ouvrir dans le Finder"
 */

import { useEffect, useState, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useVideoStore, type Clip } from "../stores/videoStore";
import { formatDuration } from "../utils/format";

interface Props {
  /** Si fourni : export d'un seul clip. Sinon : export de tous. */
  clipId?: string;
  onClose: () => void;
}

type ExportStatus = "idle" | "running" | "done" | "error";

interface ClipProgress {
  id: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  error?: string;
}

export default function ExportModal({ clipId, onClose }: Props) {
  const clips = useVideoStore((s) => s.clips);
  const videoSrc = useVideoStore((s) => s.videoSrc);
  const currentMatchId = useVideoStore((s) => s.currentMatchId);
  const videoFileName = useVideoStore((s) => s.videoFileName);

  // Retrouve le file_path depuis le store (videoSrc est l'URL HTTP locale,
  // on a besoin du path original stocké en DB)
  const [filePath, setFilePath] = useState<string | null>(null);
  const [outputDir, setOutputDir] = useState<string | null>(null);
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [progress, setProgress] = useState<ClipProgress[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [resultDir, setResultDir] = useState<string | null>(null);
  const [totalErrors, setTotalErrors] = useState(0);
  const unlistenRef = useRef<UnlistenFn[]>([]);

  // Clips à exporter
  const clipsToExport = clipId
    ? clips.filter((c) => c.id === clipId)
    : clips;

  // Charge le file_path depuis la DB au montage
  useEffect(() => {
    if (!currentMatchId) return;
    invoke<{ file_path: string }[]>("get_all_matches")
      .then((matches) => {
        const m = matches.find((m) => (m as unknown as { id: string }).id === currentMatchId);
        if (m) setFilePath((m as unknown as { file_path: string }).file_path);
      })
      .catch(console.error);
  }, [currentMatchId]);

  // Init liste de progression
  useEffect(() => {
    setProgress(
      clipsToExport.map((c) => ({
        id: c.id,
        label: c.label,
        status: "pending",
      }))
    );
  }, [clips, clipId]);

  // Cleanup listeners au démontage
  useEffect(() => {
    return () => {
      unlistenRef.current.forEach((fn) => fn());
    };
  }, []);

  const handlePickFolder = async () => {
    const dir = await openDialog({ directory: true, multiple: false });
    if (typeof dir === "string") setOutputDir(dir);
  };

  const handleExport = async () => {
    if (!filePath || !outputDir || !currentMatchId) return;

    setStatus("running");
    setCurrentIdx(0);

    // Écoute les events FFmpeg
    const unlisten: UnlistenFn[] = [];

    unlisten.push(
      await listen<{ clip_id: string; current: number; label: string }>(
        "export://progress",
        (e) => {
          setCurrentIdx(e.payload.current - 1);
          setProgress((prev) =>
            prev.map((p) =>
              p.id === e.payload.clip_id ? { ...p, status: "running" } : p
            )
          );
        }
      )
    );

    unlisten.push(
      await listen<{ clip_id: string }>("export://done", (e) => {
        setProgress((prev) =>
          prev.map((p) =>
            p.id === e.payload.clip_id ? { ...p, status: "done" } : p
          )
        );
      })
    );

    unlisten.push(
      await listen<{ clip_id: string; message: string }>(
        "export://error",
        (e) => {
          setProgress((prev) =>
            prev.map((p) =>
              p.id === e.payload.clip_id
                ? { ...p, status: "error", error: e.payload.message }
                : p
            )
          );
        }
      )
    );

    unlisten.push(
      await listen<{ output_dir: string; errors: number }>(
        "export://finished",
        (e) => {
          setResultDir(e.payload.output_dir);
          setTotalErrors(e.payload.errors);
          setStatus(e.payload.errors === clipsToExport.length ? "error" : "done");
          unlisten.forEach((fn) => fn());
        }
      )
    );

    unlistenRef.current = unlisten;

    try {
      await invoke("export_clips", {
        sourcePath: filePath,
        matchId: currentMatchId,
        clips: clipsToExport.map((c) => ({
          id: c.id,
          label: c.label,
          notes: c.notes,
          in_ms: c.inMs,
          out_ms: c.outMs,
        })),
        outputDir,
      });
    } catch (err) {
      setStatus("error");
      console.error("[ExportModal] erreur export:", err);
    }
  };

  const handleReveal = async () => {
    if (resultDir) {
      await invoke("reveal_in_finder", { path: resultDir }).catch(console.error);
    }
  };

  const totalDuration = clipsToExport.reduce(
    (acc, c) => acc + (c.outMs - c.inMs),
    0
  );
  const doneCount = progress.filter((p) => p.status === "done").length;
  const progressPercent =
    clipsToExport.length > 0 ? (doneCount / clipsToExport.length) * 100 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && status !== "running") onClose();
      }}
    >
      <div
        className="w-[480px] rounded-xl border border-ink-600 bg-ink-850 shadow-2xl flex flex-col"
        style={{ maxHeight: "80vh", boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-ink-700 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md bg-electric-500/15 border border-electric-500/30 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-electric-300" viewBox="0 0 16 16" fill="none">
                <path d="M8 2v8M5 7l3 3 3-3M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-ink-50">
                {clipId ? "Exporter le clip" : `Exporter ${clipsToExport.length} clip${clipsToExport.length > 1 ? "s" : ""}`}
              </h2>
              <p className="text-[10px] font-mono text-ink-400 mt-0.5">
                {videoFileName} · {formatDuration(totalDuration)} total
              </p>
            </div>
          </div>
          {status !== "running" && (
            <button
              type="button"
              onClick={onClose}
              className="w-6 h-6 flex items-center justify-center rounded text-ink-400 hover:text-ink-100 hover:bg-ink-700 transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {/* Corps */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">

          {/* ── Étape 1 : choix du dossier ── */}
          {status === "idle" && (
            <>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-ink-400 mb-2">
                  Dossier de sortie
                </p>
                <div className="flex items-center gap-2">
                  <div
                    className={`flex-1 px-3 py-2 rounded-md border text-[12px] font-mono truncate ${
                      outputDir
                        ? "bg-ink-900 border-ink-600 text-ink-200"
                        : "bg-ink-900 border-ink-700 text-ink-500"
                    }`}
                  >
                    {outputDir ?? "Aucun dossier sélectionné"}
                  </div>
                  <button
                    type="button"
                    onClick={handlePickFolder}
                    className="px-3 py-2 rounded-md bg-ink-700 hover:bg-ink-600 text-[12px] text-ink-200 transition-colors shrink-0"
                  >
                    Choisir…
                  </button>
                </div>
                {outputDir && (
                  <p className="text-[10px] text-ink-500 mt-1.5 font-mono">
                    Les clips seront dans <span className="text-ink-300">{outputDir}/{currentMatchId}/</span>
                  </p>
                )}
              </div>

              {/* Liste des clips à exporter */}
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-ink-400 mb-2">
                  Clips ({clipsToExport.length})
                </p>
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                  {clipsToExport.map((clip, i) => (
                    <ClipRow key={clip.id} clip={clip} index={i + 1} />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── Étape 2 : en cours ── */}
          {status === "running" && (
            <div className="flex flex-col gap-4">
              {/* Barre de progression globale */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] text-ink-300">
                    Clip {Math.min(currentIdx + 1, clipsToExport.length)} / {clipsToExport.length}
                  </span>
                  <span className="text-[11px] font-mono text-electric-300">
                    {Math.round(progressPercent)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-ink-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-electric-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Liste avec statut par clip */}
              <div className="flex flex-col gap-1 max-h-56 overflow-y-auto">
                {progress.map((p, i) => (
                  <ProgressRow key={p.id} item={p} index={i + 1} />
                ))}
              </div>
            </div>
          )}

          {/* ── Étape 3 : terminé ── */}
          {(status === "done" || status === "error") && (
            <div className="flex flex-col items-center gap-4 py-2">
              {status === "done" ? (
                <div className="w-12 h-12 rounded-full bg-pitch-500/15 border border-pitch-500/30 flex items-center justify-center">
                  <svg className="w-6 h-6 text-pitch-400" viewBox="0 0 24 24" fill="none">
                    <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              ) : (
                <div className="w-12 h-12 rounded-full bg-ember-500/15 border border-ember-500/30 flex items-center justify-center">
                  <svg className="w-6 h-6 text-ember-400" viewBox="0 0 24 24" fill="none">
                    <path d="M12 8v5M12 16v.01M12 2L2 20h20L12 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </div>
              )}

              <div className="text-center">
                <p className="text-[14px] font-semibold text-ink-50">
                  {status === "done" ? "Export terminé !" : "Export terminé avec erreurs"}
                </p>
                <p className="text-[12px] text-ink-400 mt-1">
                  {doneCount} clip{doneCount > 1 ? "s" : ""} exporté{doneCount > 1 ? "s" : ""}
                  {totalErrors > 0 && ` · ${totalErrors} erreur${totalErrors > 1 ? "s" : ""}`}
                </p>
              </div>

              {resultDir && (
                <div className="w-full px-3 py-2 rounded-md bg-ink-900 border border-ink-700">
                  <p className="text-[10px] font-mono text-ink-500 mb-0.5">Dossier de sortie</p>
                  <p className="text-[11px] font-mono text-ink-300 truncate">{resultDir}</p>
                </div>
              )}

              {/* Erreurs détaillées */}
              {totalErrors > 0 && (
                <div className="w-full flex flex-col gap-1">
                  {progress
                    .filter((p) => p.status === "error")
                    .map((p) => (
                      <div key={p.id} className="px-3 py-2 rounded-md bg-ember-500/10 border border-ember-500/20 text-[11px]">
                        <span className="text-ember-400 font-medium">{p.label}</span>
                        {p.error && <span className="text-ink-400 ml-2">{p.error}</span>}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-ink-700 shrink-0">
          {status === "idle" && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md text-[12px] text-ink-300 hover:text-ink-100 hover:bg-ink-700 transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={!outputDir || !filePath}
                className="flex items-center gap-2 px-4 py-1.5 rounded-md bg-electric-500 hover:bg-electric-400 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                  <path d="M8 2v8M5 7l3 3 3-3M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Lancer l'export
              </button>
            </div>
          )}

          {status === "running" && (
            <p className="text-center text-[11px] text-ink-400 font-mono">
              Export en cours — ne pas fermer l'application…
            </p>
          )}

          {(status === "done" || status === "error") && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md text-[12px] text-ink-300 hover:text-ink-100 hover:bg-ink-700 transition-colors"
              >
                Fermer
              </button>
              {resultDir && (
                <button
                  type="button"
                  onClick={handleReveal}
                  className="flex items-center gap-2 px-4 py-1.5 rounded-md bg-ink-700 hover:bg-ink-600 text-[12px] font-medium text-ink-100 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                    <path d="M2.5 5.5A1.5 1.5 0 014 4h2.5L8 5.5h4a1.5 1.5 0 011.5 1.5v5A1.5 1.5 0 0112 13.5H4A1.5 1.5 0 012.5 12V5.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  </svg>
                  Ouvrir dans le Finder
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ClipRow({ clip, index }: { clip: Clip; index: number }) {
  const duration = clip.outMs - clip.inMs;
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-ink-900 border border-ink-700">
      <span className="text-[9px] font-mono text-ink-500 shrink-0">#{index}</span>
      <span className="text-[12px] text-ink-200 truncate flex-1">{clip.label}</span>
      <span className="text-[10px] font-mono text-ink-400 shrink-0">{formatDuration(duration)}</span>
    </div>
  );
}

function ProgressRow({
  item,
  index,
}: {
  item: ClipProgress;
  index: number;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-ink-900 border border-ink-700">
      {/* Icône statut */}
      <div className="w-4 h-4 shrink-0 flex items-center justify-center">
        {item.status === "pending" && (
          <div className="w-2 h-2 rounded-full bg-ink-600" />
        )}
        {item.status === "running" && (
          <div className="w-3.5 h-3.5 rounded-full border-2 border-transparent border-t-electric-400 animate-spin" />
        )}
        {item.status === "done" && (
          <svg className="w-3.5 h-3.5 text-pitch-400" viewBox="0 0 14 14" fill="none">
            <path d="M3 7l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {item.status === "error" && (
          <svg className="w-3.5 h-3.5 text-ember-400" viewBox="0 0 14 14" fill="none">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </div>

      <span className="text-[9px] font-mono text-ink-500 shrink-0">#{index}</span>
      <span
        className={`text-[12px] truncate flex-1 ${
          item.status === "done"
            ? "text-ink-400 line-through decoration-ink-600"
            : item.status === "error"
            ? "text-ember-400"
            : item.status === "running"
            ? "text-ink-50"
            : "text-ink-400"
        }`}
      >
        {item.label}
      </span>

      {item.status === "running" && (
        <span className="text-[10px] font-mono text-electric-400 shrink-0">en cours…</span>
      )}
    </div>
  );
}
