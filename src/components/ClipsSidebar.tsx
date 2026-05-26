import { useState } from "react";
import { useVideoStore, type Clip } from "../stores/videoStore";
import { formatTimecode, formatDuration } from "../utils/format";
import { Tooltip } from "./Tooltip";
import { useToast } from "./useToast";
import ExportModal from "./ExportModal";

export default function ClipsSidebar() {
  const clips = useVideoStore((s) => s.clips);
  const deleteClip = useVideoStore((s) => s.deleteClip);
  const [exportClipId, setExportClipId] = useState<string | null | "all">(null);
  const { toast } = useToast();

  if (clips.length === 0) return null;

  const handleGoToClip = (clip: Clip) => {
    const player = (window as unknown as { __player?: { seekTo: (ms: number) => void; pause: () => void } }).__player;
    player?.pause();
    player?.seekTo(clip.inMs);
  };

  const handleDelete = async (clip: Clip) => {
    await deleteClip(clip.id);
    toast.info(`"${clip.label}" supprimé`);
  };

  return (
    <>
      <aside className="w-60 shrink-0 border-l border-ink-700/60 bg-ink-900 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-ink-700/60 flex items-center justify-between">
          <span className="text-[11px] font-medium text-ink-400 uppercase tracking-wider">Clips</span>
          <span
            className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md"
            style={{ background: "rgba(0,120,255,0.1)", color: "#5db3ff", border: "1px solid rgba(0,120,255,0.2)" }}
          >
            {clips.length}
          </span>
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto py-2 px-2">
          {[...clips].reverse().map((clip, idx) => (
            <ClipItem
              key={clip.id}
              clip={clip}
              number={clips.length - idx}
              onGoTo={() => handleGoToClip(clip)}
              onDelete={() => handleDelete(clip)}
              onExport={() => setExportClipId(clip.id)}
            />
          ))}
        </div>

        {/* Footer export */}
        <div className="px-3 py-3 border-t border-ink-700/60">
          <button
            type="button"
            onClick={() => setExportClipId("all")}
            className="w-full flex items-center justify-center gap-2 h-8 rounded-lg text-[12px] font-medium transition-all"
            style={{
              background: "rgba(0,120,255,0.08)",
              border: "1px solid rgba(0,120,255,0.2)",
              color: "#5db3ff",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(0,120,255,0.15)";
              e.currentTarget.style.border = "1px solid rgba(0,120,255,0.35)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(0,120,255,0.08)";
              e.currentTarget.style.border = "1px solid rgba(0,120,255,0.2)";
            }}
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
  clip, number, onGoTo, onDelete, onExport,
}: {
  clip: Clip;
  number: number;
  onGoTo: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const duration = clip.outMs - clip.inMs;
  const [confirming, setConfirming] = useState(false);

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirming) {
      onDelete();
      setConfirming(false);
    } else {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3000);
    }
  };

  return (
    <div
      className="group mb-1 rounded-xl border border-transparent hover:border-ink-700/60 transition-all overflow-hidden"
      style={{ background: "transparent" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.03)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = "transparent"; setConfirming(false); }}
    >
      <button
        type="button"
        onClick={onGoTo}
        className="w-full text-left px-3 pt-2.5 pb-2"
      >
        {/* Ligne 1 : numéro + label + durée */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[9px] font-mono text-ink-600 shrink-0">#{number}</span>
            <span className="text-[12px] font-medium text-ink-100 truncate">{clip.label}</span>
          </div>
          <span className="text-[10px] font-mono tabular-nums text-ink-500 shrink-0">
            {formatDuration(duration)}
          </span>
        </div>

        {/* Ligne 2 : timecodes */}
        <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums">
          <span style={{ color: "#4ade80" }}>I</span>
          <span className="text-ink-500">{formatTimecode(clip.inMs, false)}</span>
          <span className="text-ink-700 mx-1">→</span>
          <span style={{ color: "#fb7185" }}>O</span>
          <span className="text-ink-500">{formatTimecode(clip.outMs, false)}</span>
        </div>

        {clip.notes && (
          <p className="mt-1.5 text-[11px] text-ink-500 line-clamp-1 leading-relaxed">
            {clip.notes}
          </p>
        )}
      </button>

      {/* Actions au hover */}
      <div className="px-3 pb-2 hidden group-hover:flex items-center justify-between">
        <Tooltip label="Exporter ce clip" side="bottom">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onExport(); }}
            className="flex items-center gap-1 text-[10px] font-medium text-ink-600 hover:text-electric-400 transition-colors"
          >
            <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
              <path d="M6 1v7M4 5l2 2 2-2M1 10h10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Exporter
          </button>
        </Tooltip>

        <button
          type="button"
          onClick={handleDeleteClick}
          className={`flex items-center gap-1 text-[10px] font-medium transition-all px-1.5 py-0.5 rounded ${
            confirming
              ? "bg-ember-500/15 text-ember-400 border border-ember-500/30"
              : "text-ink-600 hover:text-ember-400"
          }`}
        >
          {confirming ? (
            <>
              <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              Confirmer
            </>
          ) : (
            <>
              <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              Supprimer
            </>
          )}
        </button>
      </div>
    </div>
  );
}
