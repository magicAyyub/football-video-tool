import { useVideoStore } from "../stores/videoStore";
import { formatTimecode, formatDuration } from "../utils/format";

export default function StatusBar() {
  const isLoaded = useVideoStore((s) => s.isLoaded);
  const isPlaying = useVideoStore((s) => s.isPlaying);
  const currentTimeMs = useVideoStore((s) => s.currentTimeMs);
  const durationMs = useVideoStore((s) => s.durationMs);
  const playbackRate = useVideoStore((s) => s.playbackRate);
  const markers = useVideoStore((s) => s.markers);
  const clearMarkers = useVideoStore((s) => s.clearMarkers);

  const progress = durationMs > 0 ? (currentTimeMs / durationMs) * 100 : 0;

  return (
    <footer className="h-12 flex items-stretch border-t border-ink-600 bg-ink-850 relative">
      {/* Indicateur de statut (gauche) */}
      <div className="flex items-center gap-2 px-4 border-r border-ink-600 min-w-[140px]">
        <StatusDot loaded={isLoaded} playing={isPlaying} />
        <span className="text-[11px] font-mono uppercase tracking-tracked text-ink-300">
          {isLoaded ? (isPlaying ? "Lecture" : "Pause") : "Aucune vidéo"}
        </span>
      </div>

      {/* Timecode principal (centre-gauche) */}
      {isLoaded && (
        <div className="flex items-center gap-4 px-5 border-r border-ink-600">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-[20px] font-medium tabular-nums text-ink-50 tracking-tight">
              {formatTimecode(currentTimeMs)}
            </span>
            <span className="text-ink-500 text-[14px] font-mono">/</span>
            <span className="font-mono text-[13px] tabular-nums text-ink-400">
              {formatTimecode(durationMs, false)}
            </span>
          </div>

          <div className="flex flex-col items-end gap-0.5 pl-4 border-l border-ink-600/60">
            <span className="text-[9px] font-mono uppercase tracking-tracked text-ink-500">
              Vitesse
            </span>
            <span className="font-mono text-[12px] tabular-nums text-electric-300">
              {playbackRate}×
            </span>
          </div>

          <div className="flex flex-col items-end gap-0.5 pl-2">
            <span className="text-[9px] font-mono uppercase tracking-tracked text-ink-500">
              Progression
            </span>
            <span className="font-mono text-[12px] tabular-nums text-ink-300">
              {progress.toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      {/* Markers (droite) */}
      <div className="flex-1 flex items-center justify-end px-4 gap-3">
        {isLoaded && (markers.inMs !== null || markers.outMs !== null) && (
          <>
            <MarkerBadge
              label="IN"
              ms={markers.inMs}
              color="pitch"
            />
            <div className="text-ink-500 text-xs">→</div>
            <MarkerBadge
              label="OUT"
              ms={markers.outMs}
              color="ember"
            />
            {markers.inMs !== null && markers.outMs !== null && (
              <div className="ml-2 flex items-center gap-1.5 px-2 h-6 rounded bg-electric-500/10 border border-electric-500/30">
                <svg className="w-3 h-3 text-electric-300" viewBox="0 0 12 12" fill="none">
                  <path d="M3 6h6M6 3v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <span className="text-[11px] font-mono tabular-nums text-electric-200">
                  {formatDuration(markers.outMs - markers.inMs)}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={clearMarkers}
              className="btn btn-ghost h-7 px-2 text-[11px]"
              title="Effacer les marqueurs (raccourci : à venir)"
            >
              Reset
            </button>
          </>
        )}
      </div>
    </footer>
  );
}

function StatusDot({ loaded, playing }: { loaded: boolean; playing: boolean }) {
  if (!loaded) {
    return <div className="w-2 h-2 rounded-full bg-ink-500" />;
  }
  if (playing) {
    return (
      <div className="relative">
        <div className="w-2 h-2 rounded-full bg-pitch-500" />
        <div className="absolute inset-0 w-2 h-2 rounded-full bg-pitch-500 animate-ping opacity-60" />
      </div>
    );
  }
  return <div className="w-2 h-2 rounded-full bg-flare-500" />;
}

function MarkerBadge({
  label,
  ms,
  color,
}: {
  label: string;
  ms: number | null;
  color: "pitch" | "ember";
}) {
  const colorClasses =
    color === "pitch"
      ? "border-pitch-500/40 bg-pitch-500/10"
      : "border-ember-500/40 bg-ember-500/10";
  const labelColor = color === "pitch" ? "text-pitch-400" : "text-ember-400";

  return (
    <div
      className={`flex items-center gap-2 px-2 h-7 rounded border ${colorClasses} ${
        ms === null ? "opacity-40" : ""
      }`}
    >
      <span className={`text-[10px] font-mono font-bold tracking-tracked ${labelColor}`}>
        {label}
      </span>
      <span className="font-mono text-[12px] tabular-nums text-ink-100">
        {ms !== null ? formatTimecode(ms) : "—"}
      </span>
    </div>
  );
}
