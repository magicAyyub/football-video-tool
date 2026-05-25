import { useEffect, useRef, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { secondsToMs, msToSeconds } from "../utils/format";

interface VideoPlayerProps {
  src: string;
  fileName: string | null;
}

/**
 * Lecteur vidéo basé sur la balise <video> native HTML5.
 *
 * Pourquoi pas video.js ? video.js ajoute du HLS/DASH/etc qu'on n'utilise
 * pas et complique la gestion du protocole asset:// de Tauri. Une balise
 * native est plus prévisible, plus rapide, et nous laisse 100% du contrôle
 * sur les contrôles personnalisés qu'on va construire.
 *
 * Pour le frame-by-frame précis on utilise requestVideoFrameCallback quand
 * disponible (WebKit/macOS le supporte depuis Safari 15.4+).
 */
export default function VideoPlayer({ src, fileName }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const setIsLoaded = useVideoStore((s) => s.setIsLoaded);
  const setIsPlaying = useVideoStore((s) => s.setIsPlaying);
  const setCurrentTimeMs = useVideoStore((s) => s.setCurrentTimeMs);
  const setDurationMs = useVideoStore((s) => s.setDurationMs);
  const playbackRate = useVideoStore((s) => s.playbackRate);

  // Setup des handlers vidéo
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    console.log("[VideoPlayer] mount avec src:", src);

    const handleLoadStart = () => {
      console.log("[VideoPlayer] loadstart");
      setIsInitializing(true);
      setLoadError(null);
    };

    const handleLoadedMetadata = () => {
      console.log("[VideoPlayer] loadedmetadata", {
        duration: video.duration,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        readyState: video.readyState,
      });
      if (Number.isFinite(video.duration)) {
        setDurationMs(secondsToMs(video.duration));
      }
      setIsLoaded(true);
    };

    const handleCanPlay = () => {
      console.log("[VideoPlayer] canplay");
      setIsInitializing(false);
    };

    const handleError = () => {
      const err = video.error;
      console.error("[VideoPlayer] error", {
        code: err?.code,
        message: err?.message,
        networkState: video.networkState,
        readyState: video.readyState,
        src: video.currentSrc,
      });

      let msg = "Erreur inconnue";
      if (err) {
        const codes: Record<number, string> = {
          1: "Chargement annulé (MEDIA_ERR_ABORTED)",
          2: "Erreur réseau (MEDIA_ERR_NETWORK)",
          3: "Décodage impossible — codec ou conteneur non supporté (MEDIA_ERR_DECODE)",
          4: "Source non lisible par cette webview (MEDIA_ERR_SRC_NOT_SUPPORTED)",
        };
        msg = codes[err.code] || `Code ${err.code}`;
        if (err.message) msg += " — " + err.message;
      }
      setLoadError(msg);
      setIsLoaded(false);
      setIsInitializing(false);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);

    video.addEventListener("loadstart", handleLoadStart);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("error", handleError);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);

    // Boucle de sync temps. requestVideoFrameCallback est plus précis si
    // dispo (synchronisé au framerate vidéo), sinon RAF.
    type VideoEl = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: DOMHighResTimeStamp) => void) => number;
    };
    const videoEl = video as VideoEl;

    if (typeof videoEl.requestVideoFrameCallback === "function") {
      console.log("[VideoPlayer] using requestVideoFrameCallback for sync");
      const tick = () => {
        if (videoRef.current) {
          setCurrentTimeMs(secondsToMs(videoRef.current.currentTime));
          videoEl.requestVideoFrameCallback?.(tick);
        }
      };
      videoEl.requestVideoFrameCallback?.(tick);

      // Fallback RAF en plus pendant les pauses pour update le temps quand seek
      const rafTick = () => {
        if (videoRef.current) {
          setCurrentTimeMs(secondsToMs(videoRef.current.currentTime));
        }
        rafIdRef.current = requestAnimationFrame(rafTick);
      };
      rafIdRef.current = requestAnimationFrame(rafTick);
    } else {
      console.log("[VideoPlayer] using requestAnimationFrame for sync");
      const tick = () => {
        if (videoRef.current) {
          setCurrentTimeMs(secondsToMs(videoRef.current.currentTime));
        }
        rafIdRef.current = requestAnimationFrame(tick);
      };
      rafIdRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      video.removeEventListener("loadstart", handleLoadStart);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("error", handleError);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Application du playback rate
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // API de contrôle exposée
  useEffect(() => {
    (window as unknown as { __player: PlayerControls }).__player = {
      play: () => videoRef.current?.play(),
      pause: () => videoRef.current?.pause(),
      togglePlay: () => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) v.play();
        else v.pause();
      },
      seekTo: (ms: number) => {
        if (videoRef.current) videoRef.current.currentTime = msToSeconds(ms);
      },
      seekBy: (deltaMs: number) => {
        const v = videoRef.current;
        if (!v) return;
        const target = Math.max(
          0,
          Math.min(v.duration || 0, v.currentTime + msToSeconds(deltaMs))
        );
        v.currentTime = target;
      },
      stepFrame: (direction: 1 | -1) => {
        const v = videoRef.current;
        if (!v) return;
        if (!v.paused) v.pause();
        const fps = useVideoStore.getState().fps || 25;
        const frameSec = 1 / fps;
        const target = Math.max(
          0,
          Math.min(v.duration || 0, v.currentTime + direction * frameSec)
        );
        v.currentTime = target;
      },
      setPlaybackRate: (rate: number) => {
        if (videoRef.current) videoRef.current.playbackRate = rate;
        useVideoStore.getState().setPlaybackRate(rate);
      },
    };
  }, []);

  return (
    <div className="w-full h-full bg-ink-950 relative flex items-center justify-center">
      <video
        ref={videoRef}
        src={src}
        controls
        playsInline
        preload="auto"
        className="max-w-full max-h-full w-auto h-auto"
        style={{ objectFit: "contain" }}
      />

      {/* Overlay de chargement */}
      {isInitializing && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-ink-950/40 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-3">
            <div className="relative w-10 h-10">
              <div className="absolute inset-0 rounded-full border-2 border-ink-700" />
              <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-electric-400 animate-spin" />
            </div>
            <span className="text-[11px] font-mono uppercase tracking-tracked text-ink-300">
              Chargement vidéo…
            </span>
          </div>
        </div>
      )}

      {/* Overlay d'erreur */}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center p-8">
          <div className="panel max-w-lg p-6 animate-slide-up bg-ink-850/95 backdrop-blur-md border-ember-500/30">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-8 h-8 rounded-full bg-ember-500/15 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-ember-400" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 5v3.5M8 11v.01M8 1.5L1.5 13h13L8 1.5z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-ink-50 font-semibold text-[14px] mb-1">
                  Impossible de lire cette vidéo
                </h3>
                <p className="text-ink-300 text-[13px] leading-relaxed">{loadError}</p>
              </div>
            </div>

            <details className="text-[11px] text-ink-400 mb-4">
              <summary className="cursor-pointer hover:text-ink-200 transition-colors select-none">
                Détails techniques
              </summary>
              <div className="mt-2 p-3 rounded bg-ink-900 font-mono break-all text-[10px] leading-relaxed border border-ink-700">
                <div>
                  <span className="text-ink-500">file:</span> {fileName}
                </div>
                <div className="mt-1">
                  <span className="text-ink-500">src:</span> {src}
                </div>
              </div>
            </details>

            <div className="pt-4 border-t border-ink-600">
              <p className="text-[11px] text-ink-300 mb-2">
                <span className="text-ink-100 font-medium">Solution :</span> ré-encoder en MP4 (H.264) avec keyframes denses
              </p>
              <code className="block p-2.5 rounded bg-ink-950 text-[10px] font-mono text-electric-200 overflow-x-auto border border-ink-700">
                ffmpeg -i input -c:v libx264 -c:a aac -g 25 -movflags +faststart out.mp4
              </code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface PlayerControls {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seekTo: (ms: number) => void;
  seekBy: (deltaMs: number) => void;
  stepFrame: (direction: 1 | -1) => void;
  setPlaybackRate: (rate: number) => void;
}
