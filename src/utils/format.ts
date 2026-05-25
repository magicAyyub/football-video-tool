/**
 * Conversion ms → timecode HH:MM:SS.mmm
 * Format précis pour annotation vidéo.
 */
export function formatTimecode(ms: number, withMs = true): string {
  if (!Number.isFinite(ms) || ms < 0) return withMs ? "00:00:00.000" : "00:00:00";

  const totalSeconds = Math.floor(ms / 1000);
  const milliseconds = Math.floor(ms % 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number, len = 2) => String(n).padStart(len, "0");

  const base = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return withMs ? `${base}.${pad(milliseconds, 3)}` : base;
}

/** Conversion ms → durée lisible compacte (ex: "6.7s", "1m23s"). */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m${String(seconds).padStart(2, "0")}s`;
}

/** Conversion secondes (float, depuis video.js) → ms entier. */
export function secondsToMs(seconds: number): number {
  return Math.round(seconds * 1000);
}

/** Conversion ms → secondes (pour passer à video.js). */
export function msToSeconds(ms: number): number {
  return ms / 1000;
}
