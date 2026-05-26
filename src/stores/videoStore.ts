import { create } from "zustand";
import type { VideoState, SelectionMarkers } from "../types";
import * as db from "../utils/db";

export interface Clip {
  id: string;
  label: string;
  notes: string;
  inMs: number;
  outMs: number;
  createdAt: number;
}

interface VideoStore extends VideoState {
  videoSrc: string | null;
  videoFileName: string | null;

  // ID du match courant (stablement dérivé du file_path)
  currentMatchId: string | null;

  markers: SelectionMarkers;
  clips: Clip[];
  isCreatingClip: boolean;

  // Actions
  setVideoSrc: (src: string, fileName: string, filePath: string) => Promise<void>;
  clearVideo: () => void;

  setIsLoaded: (loaded: boolean) => void;
  setIsPlaying: (playing: boolean) => void;
  setCurrentTimeMs: (ms: number) => void;
  setDurationMs: (ms: number) => void;
  setPlaybackRate: (rate: number) => void;
  setFps: (fps: number) => void;

  markIn: () => void;
  markOut: () => void;
  clearMarkers: () => void;

  openClipForm: () => void;
  closeClipForm: () => void;
  createClip: (label: string, notes: string) => Promise<void>;
  deleteClip: (id: string) => Promise<void>;

  loadClipsFromDb: (matchId: string) => Promise<void>;
}

/** Génère un ID stable et court à partir d'un file_path. */
function hashPath(path: string): string {
  let h = 0;
  for (let i = 0; i < path.length; i++) {
    h = (Math.imul(31, h) + path.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

export const useVideoStore = create<VideoStore>((set, get) => ({
  videoSrc: null,
  videoFileName: null,
  currentMatchId: null,

  isLoaded: false,
  isPlaying: false,
  currentTimeMs: 0,
  durationMs: 0,
  playbackRate: 1,
  fps: 25,

  markers: { inMs: null, outMs: null },
  clips: [],
  isCreatingClip: false,

  // ── Chargement d'une vidéo ───────────────────────────────────────────────

  setVideoSrc: async (src, fileName, filePath) => {
    const matchId = hashPath(filePath);

    await db.upsertMatch({
      id: matchId,
      file_path: filePath,
      file_name: fileName,
      duration_ms: 0,
      created_at: Date.now(),
    }).catch(console.error);

    set({
      videoSrc: src,
      videoFileName: fileName,
      currentMatchId: matchId,
      isLoaded: false,
      isPlaying: false,
      currentTimeMs: 0,
      durationMs: 0,
      markers: { inMs: null, outMs: null },
      clips: [],
    });

    await get().loadClipsFromDb(matchId);
  },

  clearVideo: () =>
    set({
      videoSrc: null,
      videoFileName: null,
      currentMatchId: null,
      isLoaded: false,
      isPlaying: false,
      currentTimeMs: 0,
      durationMs: 0,
      markers: { inMs: null, outMs: null },
      clips: [],
    }),

  setIsLoaded: (loaded) => set({ isLoaded: loaded }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setCurrentTimeMs: (ms) => set({ currentTimeMs: ms }),
  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setFps: (fps) => set({ fps }),

  setDurationMs: (ms) => {
    set({ durationMs: ms });
    const { currentMatchId } = get();
    if (currentMatchId && ms > 0) {
      db.updateMatchDuration(currentMatchId, ms).catch(console.error);
    }
  },

  markIn: () => {
    const current = get().currentTimeMs;
    const out = get().markers.outMs;
    set({
      markers: {
        inMs: current,
        outMs: out !== null && out <= current ? null : out,
      },
    });
  },

  markOut: () => {
    const current = get().currentTimeMs;
    const inMs = get().markers.inMs;
    if (inMs !== null && current <= inMs) return;
    set({ markers: { inMs, outMs: current } });
  },

  clearMarkers: () => set({ markers: { inMs: null, outMs: null } }),

  openClipForm: () => {
    const { markers } = get();
    if (markers.inMs === null || markers.outMs === null) return;
    const player = (window as unknown as { __player?: { pause: () => void } }).__player;
    player?.pause();
    set({ isCreatingClip: true });
  },

  closeClipForm: () => set({ isCreatingClip: false }),

  createClip: async (label, notes) => {
    const { markers, clips, currentMatchId } = get();
    if (markers.inMs === null || markers.outMs === null) return;
    if (!currentMatchId) return;

    const newClip: Clip = {
      id: crypto.randomUUID(),
      label: label.trim() || `Clip ${clips.length + 1}`,
      notes: notes.trim(),
      inMs: markers.inMs,
      outMs: markers.outMs,
      createdAt: Date.now(),
    };

    await db.saveClip({
      id: newClip.id,
      match_id: currentMatchId,
      label: newClip.label,
      notes: newClip.notes,
      in_ms: newClip.inMs,
      out_ms: newClip.outMs,
      created_at: newClip.createdAt,
    }).catch(console.error);

    set({
      clips: [...clips, newClip],
      isCreatingClip: false,
      markers: { inMs: null, outMs: null },
    });
  },

  deleteClip: async (id) => {
    await db.deleteClip(id).catch(console.error);
    set((state) => ({ clips: state.clips.filter((c) => c.id !== id) }));
  },

  loadClipsFromDb: async (matchId) => {
    const dbClips = await db.getClipsForMatch(matchId).catch(() => []);
    const clips: Clip[] = dbClips.map((c) => ({
      id: c.id,
      label: c.label,
      notes: c.notes,
      inMs: c.in_ms,
      outMs: c.out_ms,
      createdAt: c.created_at,
    }));
    set({ clips });
  },
}));
