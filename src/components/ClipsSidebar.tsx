import { useState } from "react";
import { useVideoStore, type Clip } from "../stores/videoStore";
import { formatTimecode, formatDuration } from "../utils/format";
import ExportModal from "./ExportModal";

export default function ClipsSidebar() {
  const clips = useVideoStore((s) => s.clips);
  const deleteClip = useVideoStore((s) => s.deleteClip);
  const [exportClipId, setExportClipId] = useState<string | null | "all">(null);

  if (clips.length === 0) return null;

  const handleGoToClip = (clip: Clip) => {
    const player = (window as unknown as { __player?: { seekTo: (ms: number) => void; pause: () => void } }).__player;
    player?.pause();
    player?.seekTo(clip.inMs);
  };

  return (
    <>
      <aside className="w-64 shrink-0 border-l border-ink-600 bg-ink-850 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-ink-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-electric-400" viewBox="0 0 14 14" fill="none">
              <rect x="1" y="3" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
              <path d="M5 6l3 1.5L5 9V6z" fill="currentColor" />
            </svg>
            <span className="text-[11px] font-mono uppercase tracking-widest text-ink-300">Clips</span>
          </div>
          <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-electric-500/15 border border-electric-500/25 text-electric-300">
            {clips.length}
          </span>
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto py-2">
          {[...clips].reverse().map((clip, idx) => (
            <ClipItem
              key={clip.id}
              clip={clip}
              number={clips.length - idx}
              onGoTo={() => handleGoToClip(clip)}
              onDelete={() => deleteClip(clip.id)}
              onExport={() => setExportClipId(clip.id)}
            />
          ))}
        </div>

        {/* Footer export tous */}
        <div className="px-3 py-3 border-t border-ink-700">
          <button
            type="button"
            onClick={() => setExportClipId("all")}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-electric-500/10 border border-electric-500/25 hover:bg-electric-500/20 hover:border-electric-500/40 text-[12px] font-medium text-electric-300 transition-all"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
              <path d="M8 2v8M5 7l3 3 3-3M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Exporter tous les clips
          </button>
        </div>
      </aside>

      {exportClipId !== null && (
        <ExportModal
          clipId={exportClipId === "all" ? undefined : exportClipId}
          onClose={() => setExportClipId(null)}
        />
      )}
    </>
  );
}

function ClipItem({
  clip,
  number,
  onGoTo,
  onDelete,
  onExport,
}: {
  clip: Clip;
  number: number;
  onGoTo: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const duration = clip.outMs - clip.inMs;

  return (
    <div className="group mx-2 mb-1 rounded-lg border border-transparent hover:border-ink-600 hover:bg-ink-800 transition-all">
      <button
        type="button"
        onClick={onGoTo}
        className="w-full text-left px-3 py-2.5"
      >
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 text-[9px] font-mono text-ink-500">#{number}</span>
            <span className="text-[12px] font-medium text-ink-100 truncate">{clip.label}</span>
          </div>
          <span className="shrink-0 text-[10px] font-mono tabular-nums text-electric-300 bg-electric-500/10 px-1.5 py-0.5 rounded">
            {formatDuration(duration)}
          </span>
        </div>

        <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums text-ink-500">
          <span className="text-pitch-500 font-bold">I</span>
          <span>{formatTimecode(clip.inMs, false)}</span>
          <span className="mx-1">→</span>
          <span className="text-ember-500 font-bold">O</span>
          <span>{formatTimecode(clip.outMs, false)}</span>
        </div>

        {clip.notes && (
          <p className="mt-1.5 text-[11px] text-ink-400 line-clamp-2 leading-relaxed">
            {clip.notes}
          </p>
        )}
      </button>

      {/* Actions hover */}
      <div className="px-3 pb-2 hidden group-hover:flex items-center justify-between">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onExport(); }}
          className="text-[10px] font-mono text-ink-500 hover:text-electric-400 transition-colors flex items-center gap-1"
        >
          <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" fill="none">
            <path d="M5 1v6M3 4l2 2 2-2M1 8h8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Exporter
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="text-[10px] font-mono text-ink-500 hover:text-ember-400 transition-colors flex items-center gap-1"
        >
          <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" fill="none">
            <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          Supprimer
        </button>
      </div>
    </div>
  );
}
