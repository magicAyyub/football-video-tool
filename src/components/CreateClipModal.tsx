import { useEffect, useRef, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { formatTimecode, formatDuration } from "../utils/format";

export default function CreateClipModal() {
  const isCreatingClip = useVideoStore((s) => s.isCreatingClip);
  const closeClipForm = useVideoStore((s) => s.closeClipForm);
  const createClip = useVideoStore((s) => s.createClip);
  const markers = useVideoStore((s) => s.markers);
  const clips = useVideoStore((s) => s.clips);

  const [label, setLabel] = useState("");
  const [notes, setNotes] = useState("");
  const labelRef = useRef<HTMLInputElement>(null);

  // Focus auto sur le label à l'ouverture + reset
  useEffect(() => {
    if (isCreatingClip) {
      setLabel("");
      setNotes("");
      setTimeout(() => labelRef.current?.focus(), 50);
    }
  }, [isCreatingClip]);

  if (!isCreatingClip || markers.inMs === null || markers.outMs === null) {
    return null;
  }

  const duration = markers.outMs - markers.inMs;
  const clipNumber = clips.length + 1;

  const handleSubmit = () => {
    createClip(label, notes);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === "Escape") {
      closeClipForm();
    }
  };

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) closeClipForm(); }}
    >
      <div
        className="w-[420px] rounded-xl border border-ink-600 bg-ink-850 shadow-2xl"
        style={{ boxShadow: "0 24px 64px rgba(0,0,0,0.6)" }}
        onKeyDown={handleKeyDown}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-ink-700">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md bg-electric-500/15 border border-electric-500/30 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-electric-300" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-ink-50">Nouveau clip</h2>
              <p className="text-[10px] font-mono text-ink-400 mt-0.5">Clip #{clipNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeClipForm}
            className="w-6 h-6 flex items-center justify-center rounded text-ink-400 hover:text-ink-100 hover:bg-ink-700 transition-colors"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Résumé in/out */}
        <div className="mx-5 mt-4 flex items-center gap-2 px-3 py-2.5 rounded-lg bg-ink-900 border border-ink-700">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono font-bold tracking-widest text-pitch-400">IN</span>
            <span className="font-mono text-[12px] tabular-nums text-ink-100">{formatTimecode(markers.inMs)}</span>
          </div>
          <div className="flex-1 mx-2 h-px bg-ink-600" />
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-electric-500/10 border border-electric-500/20">
            <svg className="w-2.5 h-2.5 text-electric-400" viewBox="0 0 10 10" fill="none">
              <path d="M1 5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="font-mono text-[11px] text-electric-200">{formatDuration(duration)}</span>
          </div>
          <div className="flex-1 mx-2 h-px bg-ink-600" />
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono font-bold tracking-widest text-ember-400">OUT</span>
            <span className="font-mono text-[12px] tabular-nums text-ink-100">{formatTimecode(markers.outMs)}</span>
          </div>
        </div>

        {/* Formulaire */}
        <div className="px-5 pt-4 pb-5 flex flex-col gap-3">
          {/* Label */}
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-ink-400 mb-1.5">
              Label <span className="text-electric-400 normal-case tracking-normal">(requis)</span>
            </label>
            <input
              ref={labelRef}
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`Clip ${clipNumber}`}
              className="w-full px-3 py-2 rounded-md bg-ink-900 border border-ink-600 text-[13px] text-ink-50 placeholder:text-ink-500 focus:outline-none focus:border-electric-500 focus:ring-1 focus:ring-electric-500/40 transition-colors"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-ink-400 mb-1.5">
              Notes <span className="text-ink-500 normal-case tracking-normal">(optionnel)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Description, tags, contexte…"
              rows={2}
              className="w-full px-3 py-2 rounded-md bg-ink-900 border border-ink-600 text-[13px] text-ink-50 placeholder:text-ink-500 focus:outline-none focus:border-electric-500 focus:ring-1 focus:ring-electric-500/40 transition-colors resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-ink-500 font-mono">
              <kbd className="px-1 py-0.5 rounded bg-ink-700 border border-ink-600 text-ink-300">Enter</kbd> pour créer ·{" "}
              <kbd className="px-1 py-0.5 rounded bg-ink-700 border border-ink-600 text-ink-300">Esc</kbd> pour annuler
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeClipForm}
                className="px-3 py-1.5 rounded-md text-[12px] text-ink-300 hover:text-ink-100 hover:bg-ink-700 transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-electric-500 hover:bg-electric-400 text-[12px] font-medium text-white transition-colors"
              >
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6h8M6 2v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Créer le clip
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
