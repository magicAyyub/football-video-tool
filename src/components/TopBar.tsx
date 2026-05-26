import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { Tooltip } from "./Tooltip";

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
        filters: [{ name: "Vidéo", extensions: ["mp4", "mkv", "mov", "avi", "webm", "m4v"] }],
      });

      if (typeof selected === "string") {
        setIsLoading(true);
        try {
          const result = await invoke<VideoUrl>("register_video_file", { path: selected });
          const fileName = selected.split(/[/\\]/).pop() ?? "video";
          await setVideoSrc(result.url, fileName, selected);
        } catch (err) {
          console.error("[TopBar] erreur:", err);
          alert(`Impossible de charger le fichier : ${err}`);
        } finally {
          setIsLoading(false);
        }
      }
    } catch (err) {
      console.error("[TopBar] erreur dialog:", err);
    }
  };

  return (
    <header className="h-12 flex items-center justify-between px-4 border-b border-ink-700/80 bg-ink-900 relative shrink-0">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ink-600/50 to-transparent" />

      {/* Logo + nom */}
      <div className="flex items-center gap-3">
        <Logo />
        <span className="text-[13px] font-semibold text-ink-100 tracking-tight">
          Football Video Tool
        </span>
      </div>

      {/* Centre : fichier ouvert */}
      {videoFileName && (
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-md bg-ink-800/70 border border-ink-700 max-w-sm">
          <div
            className="w-1.5 h-1.5 rounded-full bg-pitch-500 shrink-0"
            style={{ boxShadow: "0 0 5px rgb(34 197 94 / 0.5)" }}
          />
          <span className="text-[12px] text-ink-300 truncate font-mono">
            {videoFileName}
          </span>
          <Tooltip label="Fermer la vidéo" side="bottom">
            <button
              type="button"
              onClick={clearVideo}
              className="text-ink-500 hover:text-ink-200 transition-colors shrink-0 ml-1"
              aria-label="Fermer la vidéo"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </Tooltip>
        </div>
      )}

      {/* Actions droite */}
      <div className="flex items-center gap-2">
        <Tooltip label="Bibliothèque des matchs" side="bottom">
          <button
            type="button"
            onClick={onOpenLibrary}
            className="flex items-center gap-2 h-8 px-3 rounded-md text-[12px] font-medium text-ink-300 hover:text-ink-100 hover:bg-ink-800 border border-transparent hover:border-ink-700 transition-all"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="3" width="3" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
              <rect x="6.5" y="3" width="3" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
              <rect x="11" y="3" width="3" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            Bibliothèque
          </button>
        </Tooltip>

        <button
          type="button"
          onClick={handleOpenFile}
          disabled={isLoading}
          className="flex items-center gap-2 h-8 px-3 rounded-md text-[12px] font-medium bg-electric-500 hover:bg-electric-400 active:bg-electric-600 text-white disabled:opacity-50 transition-all"
          style={{ boxShadow: "0 1px 6px rgba(0,120,255,0.3)" }}
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              Chargement…
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                <path d="M2.5 5.5A1.5 1.5 0 014 4h2.5L8 5.5h4a1.5 1.5 0 011.5 1.5v5A1.5 1.5 0 0112 13.5H4A1.5 1.5 0 012.5 12V5.5z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
              Ouvrir une vidéo
            </>
          )}
        </button>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <div
      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
      style={{
        background: "linear-gradient(135deg, #1a5fff 0%, #0040cc 100%)",
        boxShadow: "0 1px 8px rgba(0,96,255,0.35), inset 0 1px 0 rgba(255,255,255,0.15)",
      }}
    >
      <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
        <polygon
          points="8,2 13.5,5 13.5,11 8,14 2.5,11 2.5,5"
          stroke="white"
          strokeWidth="1.2"
          fill="none"
          opacity="0.85"
        />
        <circle cx="8" cy="8" r="1.8" fill="white" opacity="0.95" />
      </svg>
    </div>
  );
}
