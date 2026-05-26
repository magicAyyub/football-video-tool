import { useEffect, useRef, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { formatTimecode, formatDuration } from "../utils/format";
import { useToast } from "./useToast";

export default function CreateClipModal() {
  const isCreatingClip = useVideoStore((s) => s.isCreatingClip);
  const closeClipForm = useVideoStore((s) => s.closeClipForm);
  const createClip = useVideoStore((s) => s.createClip);
  const markers = useVideoStore((s) => s.markers);
  const clips = useVideoStore((s) => s.clips);
  const { toast } = useToast();

  const [label, setLabel] = useState("");
  const [notes, setNotes] = useState("");
  const labelRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCreatingClip) {
      setLabel("");
      setNotes("");
      setTimeout(() => labelRef.current?.focus(), 50);
    }
  }, [isCreatingClip]);

  if (!isCreatingClip || markers.inMs === null || markers.outMs === null) return null;

  const duration = markers.outMs - markers.inMs;
  const clipNumber = clips.length + 1;

  const handleSubmit = async () => {
    const finalLabel = label.trim() || `Clip ${clipNumber}`;
    await createClip(label, notes);
    toast.success(`"${finalLabel}" ajouté`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
    if (e.key === "Escape") closeClipForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) closeClipForm(); }}
    >
      <div
        className="w-[460px] rounded-2xl border border-ink-700/80 flex flex-col overflow-hidden animate-slide-up"
        style={{
          background: "rgba(14,18,24,0.97)",
          boxShadow: "0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)",
        }}
        onKeyDown={handleKeyDown}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-5">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-50 tracking-tight">
              Nouveau clip
            </h2>
            <p className="text-[12px] text-ink-500 mt-0.5">Clip #{clipNumber}</p>
          </div>
          <button
            type="button"
            onClick={closeClipForm}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-500 hover:text-ink-200 hover:bg-ink-800 transition-all"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Résumé IN → OUT */}
        <div className="mx-6 mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-ink-900/80 border border-ink-700/60">
          <div className="flex items-center gap-2">
            <span
              className="text-[9px] font-bold tracking-widest px-1.5 py-0.5 rounded"
              style={{ background: "rgba(34,197,94,0.12)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.2)" }}
            >
              IN
            </span>
            <span className="font-mono text-[12px] tabular-nums text-ink-200">
              {formatTimecode(markers.inMs)}
            </span>
          </div>

          <div className="flex-1 flex items-center gap-2">
            <div className="flex-1 h-px bg-ink-700" />
            <span
              className="text-[11px] font-mono font-medium tabular-nums px-2 py-0.5 rounded-md"
              style={{ background: "rgba(0,120,255,0.1)", color: "#5db3ff", border: "1px solid rgba(0,120,255,0.2)" }}
            >
              {formatDuration(duration)}
            </span>
            <div className="flex-1 h-px bg-ink-700" />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[12px] tabular-nums text-ink-200">
              {formatTimecode(markers.outMs)}
            </span>
            <span
              className="text-[9px] font-bold tracking-widest px-1.5 py-0.5 rounded"
              style={{ background: "rgba(244,63,94,0.12)", color: "#fb7185", border: "1px solid rgba(244,63,94,0.2)" }}
            >
              OUT
            </span>
          </div>
        </div>

        {/* Formulaire */}
        <div className="px-6 pb-6 flex flex-col gap-4">
          {/* Label */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-ink-400 uppercase tracking-wider">
              Label
            </label>
            <input
              ref={labelRef}
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`Clip ${clipNumber}`}
              className="w-full px-4 py-2.5 rounded-xl text-[13px] text-ink-50 placeholder:text-ink-600 transition-all outline-none"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
              onFocus={(e) => {
                e.currentTarget.style.border = "1px solid rgba(0,120,255,0.5)";
                e.currentTarget.style.boxShadow = "0 0 0 3px rgba(0,120,255,0.1)";
              }}
              onBlur={(e) => {
                e.currentTarget.style.border = "1px solid rgba(255,255,255,0.08)";
                e.currentTarget.style.boxShadow = "none";
              }}
            />
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-ink-400 uppercase tracking-wider">
              Notes <span className="normal-case text-ink-600">(optionnel)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Description, contexte, tags…"
              rows={2}
              className="w-full px-4 py-2.5 rounded-xl text-[13px] text-ink-50 placeholder:text-ink-600 resize-none transition-all outline-none"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
              onFocus={(e) => {
                e.currentTarget.style.border = "1px solid rgba(0,120,255,0.5)";
                e.currentTarget.style.boxShadow = "0 0 0 3px rgba(0,120,255,0.1)";
              }}
              onBlur={(e) => {
                e.currentTarget.style.border = "1px solid rgba(255,255,255,0.08)";
                e.currentTarget.style.boxShadow = "none";
              }}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5 text-ink-600">
              <span className="inline-flex items-center h-5 px-1.5 rounded bg-ink-800 border border-ink-700 text-[10px] font-mono text-ink-400">Enter</span>
              <span className="text-[11px]">pour créer</span>
              <span className="mx-1">·</span>
              <span className="inline-flex items-center h-5 px-1.5 rounded bg-ink-800 border border-ink-700 text-[10px] font-mono text-ink-400">Esc</span>
              <span className="text-[11px]">pour annuler</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeClipForm}
                className="h-8 px-4 rounded-lg text-[12px] font-medium text-ink-400 hover:text-ink-100 hover:bg-ink-800 transition-all"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="h-8 px-4 rounded-lg text-[12px] font-semibold text-white transition-all"
                style={{
                  background: "linear-gradient(135deg, #0078ff, #0055cc)",
                  boxShadow: "0 1px 8px rgba(0,120,255,0.4), inset 0 1px 0 rgba(255,255,255,0.15)",
                }}
              >
                Créer le clip
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
