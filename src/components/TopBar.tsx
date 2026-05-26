import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { useVideoStore } from "../stores/videoStore";

interface VideoUrl {
  url: string;
  id: string;
}

interface TopBarProps {
  onOpenLibrary: () => void;
}

export default function TopBar({ onOpenLibrary }: TopBarProps) {
  const videoFileName = useVideoStore((s) => s.videoFileName);
  const setVideoSrc = useVideoStore((s) => s.setVideoSrc);
  const clearVideo = useVideoStore((s) => s.clearVideo);
  const [isLoading, setIsLoading] = useState(false);

  const handleOpenFile = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Vidéo",
            extensions: ["mp4", "mkv", "mov", "avi", "webm", "m4v"],
          },
        ],
      });

      if (typeof selected === "string") {
        setIsLoading(true);
        try {
          const result = await invoke<VideoUrl>("register_video_file", {
            path: selected,
          });
          const fileName = selected.split(/[/\\]/).pop() ?? "video";

          // On passe maintenant aussi le filePath original pour l'ID en DB
          await setVideoSrc(result.url, fileName, selected);
        } catch (err) {
          console.error("[TopBar] erreur enregistrement fichier :", err);
          alert(`Impossible de charger le fichier : ${err}`);
        } finally {
          setIsLoading(false);
        }
      }
    } catch (err) {
      console.error("[TopBar] erreur ouverture dialog :", err);
    }
  };

  return (
    <header className="h-14 flex items-center justify-between px-5 border-b border-ink-600 bg-ink-850 relative shrink-0">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-electric-500/30 to-transparent" />

      <div className="flex items-center gap-4">
        <Logo />
        <div className="h-5 w-px bg-ink-600" />
        <div className="flex flex-col leading-none">
          <span className="text-[13px] font-semibold tracking-tight text-ink-50">
            Football Video Tool
          </span>
          <span className="text-[10px] font-mono uppercase tracking-tracked text-ink-400 mt-0.5">
            v0.2 · Étape 3
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {videoFileName && (
          <div className="flex items-center gap-3 px-3 py-1.5 rounded-md bg-ink-800 border border-ink-600 max-w-md">
            <div className="w-1.5 h-1.5 rounded-full bg-pitch-500 animate-pulse-soft shrink-0" />
            <span className="text-[12px] font-mono text-ink-200 truncate">
              {videoFileName}
            </span>
            <button
              type="button"
              onClick={clearVideo}
              className="text-ink-400 hover:text-ember-400 transition-colors shrink-0"
              title="Fermer la vidéo"
              aria-label="Fermer la vidéo"
            >
              <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={handleOpenFile}
          className="btn btn-primary"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              Chargement…
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                <path
                  d="M2.5 5.5A1.5 1.5 0 014 4h2.5L8 5.5h4a1.5 1.5 0 011.5 1.5v5A1.5 1.5 0 0112 13.5H4A1.5 1.5 0 012.5 12V5.5z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              Ouvrir une vidéo
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="btn btn-secondary"
          title="Ouvrir la bibliothèque"
          aria-label="Ouvrir la bibliothèque"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
            <path
              d="M2 3h4v10H2V3zm5 0h4v10H7V3zm5 0h2v10h-2V3z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          Bibliothèque
        </button>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <div className="relative w-8 h-8 rounded-md bg-gradient-to-br from-electric-400 to-electric-600 flex items-center justify-center shadow-lg shadow-electric-500/20">
      <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 3l2.5 5.5L12 12l-2.5-3.5L12 3z" fill="currentColor" opacity="0.9" />
        <path d="M12 21l-2.5-5.5L12 12l2.5 3.5L12 21z" fill="currentColor" opacity="0.6" />
      </svg>
      <div className="absolute inset-0 rounded-md ring-1 ring-inset ring-white/10" />
    </div>
  );
}
