import { create } from "zustand";
import type { VideoState, SelectionMarkers } from "../types";

interface VideoStore extends VideoState {
  // Fichier chargé
  videoSrc: string | null;
  videoFileName: string | null;

  // Marqueurs in/out pour création de clip
  markers: SelectionMarkers;

  // Actions
  setVideoSrc: (src: string, fileName: string) => void;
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
}

export const useVideoStore = create<VideoStore>((set, get) => ({
  videoSrc: null,
  videoFileName: null,

  isLoaded: false,
  isPlaying: false,
  currentTimeMs: 0,
  durationMs: 0,
  playbackRate: 1,
  fps: 25, // valeur par défaut, sera détectée si possible

  markers: { inMs: null, outMs: null },

  setVideoSrc: (src, fileName) =>
    set({
      videoSrc: src,
      videoFileName: fileName,
      isLoaded: false,
      isPlaying: false,
      currentTimeMs: 0,
      durationMs: 0,
      markers: { inMs: null, outMs: null },
    }),

  clearVideo: () =>
    set({
      videoSrc: null,
      videoFileName: null,
      isLoaded: false,
      isPlaying: false,
      currentTimeMs: 0,
      durationMs: 0,
      markers: { inMs: null, outMs: null },
    }),

  setIsLoaded: (loaded) => set({ isLoaded: loaded }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setCurrentTimeMs: (ms) => set({ currentTimeMs: ms }),
  setDurationMs: (ms) => set({ durationMs: ms }),
  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setFps: (fps) => set({ fps }),

  markIn: () => {
    const current = get().currentTimeMs;
    const out = get().markers.outMs;
    // Si on pose un IN après le OUT actuel, on reset le OUT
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
    // OUT doit être après IN
    if (inMs !== null && current <= inMs) return;
    set({ markers: { inMs, outMs: current } });
  },

  clearMarkers: () => set({ markers: { inMs: null, outMs: null } }),
}));
