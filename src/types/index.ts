/**
 * Types du domaine pour Football Video Tool.
 * Volontairement minimaux : un match, des clips, c'est tout.
 */

export interface Match {
  id: string;
  name: string;
  videoPath: string;
  durationMs: number;
  fps: number;
  createdAt: string;
}

export interface Clip {
  id: string;
  matchId: string;
  startMs: number;
  endMs: number;
  label: string;
  notes: string;
  createdAt: string;
}

/** État interne du lecteur vidéo. */
export interface VideoState {
  isLoaded: boolean;
  isPlaying: boolean;
  currentTimeMs: number;
  durationMs: number;
  playbackRate: number;
  fps: number;
}

/** Marqueurs in/out en cours de sélection (avant création de clip). */
export interface SelectionMarkers {
  inMs: number | null;
  outMs: number | null;
}
