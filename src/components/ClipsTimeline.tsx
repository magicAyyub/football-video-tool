/**
 * ClipsTimeline — barre temporelle sous la vidéo.
 *
 * Fonctionnalités :
 * - Affiche tous les clips du match en cours comme marqueurs colorés
 * - Zoom/dézoom à la molette (1x → 20x)
 * - Clic sur la timeline = seek vidéo
 * - Clic sur un marqueur = seek au IN du clip
 * - Curseur de lecture animé
 * - Marqueurs IN/OUT en cours de sélection
 * - Scroll horizontal automatique pour suivre la tête de lecture
 */

import { useEffect, useRef, useCallback } from "react";
import { useVideoStore } from "../stores/videoStore";
import { formatTimecode } from "../utils/format";

const TIMELINE_HEIGHT = 56;
const CLIP_TRACK_Y = 28;       // y de la piste clips (milieu bas)
const CLIP_HEIGHT = 10;
const RULER_HEIGHT = 18;        // hauteur de la règle en haut
const MIN_ZOOM = 1;
const MAX_ZOOM = 20;

export default function ClipsTimeline() {
  const isLoaded = useVideoStore((s) => s.isLoaded);
  const durationMs = useVideoStore((s) => s.durationMs);
  const currentTimeMs = useVideoStore((s) => s.currentTimeMs);
  const clips = useVideoStore((s) => s.clips);
  const markers = useVideoStore((s) => s.markers);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoomRef = useRef(1);
  const scrollRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastDrawRef = useRef<{ time: number; zoom: number; scroll: number }>({
    time: -1, zoom: -1, scroll: -1,
  });

  // ── Dessin canvas ──────────────────────────────────────────────────────────

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const W = container.clientWidth;
    const H = TIMELINE_HEIGHT;

    // Resize canvas si nécessaire
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const zoom = zoomRef.current;
    const scroll = scrollRef.current;
    const totalW = W * zoom;

    // Helpers de conversion
    const msToX = (ms: number) => (ms / durationMs) * totalW - scroll;
    const xToMs = (x: number) => ((x + scroll) / totalW) * durationMs;

    // ── Fond ────────────────────────────────────────────────────────────────
    ctx.fillStyle = "#0f1117";
    ctx.fillRect(0, 0, W, H);

    // ── Règle + graduations ─────────────────────────────────────────────────
    // Choisit un intervalle de tick adapté au zoom
    const targetTickPx = 80;
    const msPerPx = durationMs / totalW;
    const rawIntervalMs = targetTickPx * msPerPx;

    // Arrondit à une valeur "propre" (5s, 10s, 30s, 1m, 5m, 10m…)
    const niceIntervals = [
      5_000, 10_000, 15_000, 30_000,
      60_000, 120_000, 300_000, 600_000, 1_800_000,
    ];
    const intervalMs = niceIntervals.find((v) => v >= rawIntervalMs) ?? niceIntervals[niceIntervals.length - 1];

    const firstTick = Math.ceil((xToMs(0)) / intervalMs) * intervalMs;

    ctx.font = "9px 'JetBrains Mono', monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "center";

    for (let t = firstTick; t <= durationMs; t += intervalMs) {
      const x = msToX(t);
      if (x < -50 || x > W + 50) continue;

      // Trait de graduation
      ctx.strokeStyle = "#2a2d3a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, RULER_HEIGHT);
      ctx.stroke();

      // Label timecode
      ctx.fillStyle = "#4a5068";
      ctx.fillText(formatTimecode(t, false), x, 3);
    }

    // Ligne de séparation règle / piste
    ctx.strokeStyle = "#1e2130";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER_HEIGHT);
    ctx.lineTo(W, RULER_HEIGHT);
    ctx.stroke();

    // ── Clips ────────────────────────────────────────────────────────────────
    for (const clip of clips) {
      const x1 = msToX(clip.inMs);
      const x2 = msToX(clip.outMs);
      const cw = Math.max(x2 - x1, 2);
      const cy = CLIP_TRACK_Y;

      if (x2 < 0 || x1 > W) continue;

      // Corps du clip
      ctx.fillStyle = "rgba(99, 102, 241, 0.35)";
      ctx.beginPath();
      ctx.roundRect(x1, cy - CLIP_HEIGHT / 2, cw, CLIP_HEIGHT, 3);
      ctx.fill();

      // Bordure
      ctx.strokeStyle = "rgba(129, 140, 248, 0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x1, cy - CLIP_HEIGHT / 2, cw, CLIP_HEIGHT, 3);
      ctx.stroke();

      // Label si assez large
      if (cw > 30) {
        ctx.save();
        ctx.clip();
        ctx.font = "bold 8px 'JetBrains Mono', monospace";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillStyle = "#a5b4fc";
        ctx.fillText(clip.label, x1 + 4, cy);
        ctx.restore();

        // Reset clip pour la suite
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
      }
    }

    // ── Marqueurs IN/OUT en cours ────────────────────────────────────────────
    if (markers.inMs !== null) {
      const x = msToX(markers.inMs);
      if (x >= 0 && x <= W) {
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(x - 0.5, RULER_HEIGHT, 1, H - RULER_HEIGHT);
        // Triangle indicateur
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.moveTo(x, RULER_HEIGHT + 1);
        ctx.lineTo(x + 6, RULER_HEIGHT + 7);
        ctx.lineTo(x, RULER_HEIGHT + 7);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (markers.outMs !== null) {
      const x = msToX(markers.outMs);
      if (x >= 0 && x <= W) {
        ctx.fillStyle = "#f97316";
        ctx.fillRect(x - 0.5, RULER_HEIGHT, 1, H - RULER_HEIGHT);
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(x, RULER_HEIGHT + 1);
        ctx.lineTo(x - 6, RULER_HEIGHT + 7);
        ctx.lineTo(x, RULER_HEIGHT + 7);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Zone IN→OUT colorée
    if (markers.inMs !== null && markers.outMs !== null) {
      const x1 = msToX(markers.inMs);
      const x2 = msToX(markers.outMs);
      ctx.fillStyle = "rgba(99, 230, 160, 0.07)";
      ctx.fillRect(Math.max(x1, 0), RULER_HEIGHT, Math.min(x2, W) - Math.max(x1, 0), H - RULER_HEIGHT);
    }

    // ── Curseur de lecture ──────────────────────────────────────────────────
    const cursorX = msToX(currentTimeMs);
    if (cursorX >= 0 && cursorX <= W) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cursorX, 0);
      ctx.lineTo(cursorX, H);
      ctx.stroke();

      // Tête triangulaire en haut
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(cursorX - 5, 0);
      ctx.lineTo(cursorX + 5, 0);
      ctx.lineTo(cursorX, 7);
      ctx.closePath();
      ctx.fill();
    }

    // Reset transform après redraw
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [durationMs, currentTimeMs, clips, markers]);

  // ── Boucle RAF ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const loop = () => {
      const { time, zoom, scroll } = lastDrawRef.current;
      if (
        time !== currentTimeMs ||
        zoom !== zoomRef.current ||
        scroll !== scrollRef.current
      ) {
        lastDrawRef.current = {
          time: currentTimeMs,
          zoom: zoomRef.current,
          scroll: scrollRef.current,
        };
        draw();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [draw, currentTimeMs]);

  // Redraw si clips ou markers changent
  useEffect(() => {
    lastDrawRef.current.time = -1; // force redraw
  }, [clips, markers]);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      lastDrawRef.current.time = -1;
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // ── Auto-scroll pour suivre la tête de lecture ──────────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !durationMs) return;

    const W = container.clientWidth;
    const zoom = zoomRef.current;
    const totalW = W * zoom;
    const cursorX = (currentTimeMs / durationMs) * totalW - scrollRef.current;

    // Si le curseur sort de la zone visible (marge 10%), on scroll
    const margin = W * 0.1;
    if (cursorX > W - margin) {
      scrollRef.current = Math.min(
        (currentTimeMs / durationMs) * totalW - margin,
        totalW - W
      );
    } else if (cursorX < margin && scrollRef.current > 0) {
      scrollRef.current = Math.max(
        (currentTimeMs / durationMs) * totalW - W * 0.5,
        0
      );
    }
  }, [currentTimeMs, durationMs]);

  // ── Événements souris ────────────────────────────────────────────────────────

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const container = containerRef.current;
      if (!container || !durationMs) return;

      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const W = container.clientWidth;

      const oldZoom = zoomRef.current;
      const delta = e.deltaY > 0 ? 0.85 : 1 / 0.85;
      const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, oldZoom * delta));

      // Zoom centré sur la position de la souris
      const oldTotalW = W * oldZoom;
      const newTotalW = W * newZoom;
      const mouseMs = ((mouseX + scrollRef.current) / oldTotalW) * durationMs;
      scrollRef.current = Math.max(
        0,
        Math.min(
          newTotalW - W,
          (mouseMs / durationMs) * newTotalW - mouseX
        )
      );

      zoomRef.current = newZoom;
      lastDrawRef.current.time = -1;
    },
    [durationMs]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      const container = containerRef.current;
      if (!container || !durationMs) return;

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const W = container.clientWidth;
      const totalW = W * zoomRef.current;
      const ms = Math.max(0, Math.min(durationMs, ((x + scrollRef.current) / totalW) * durationMs));

      // Vérifie si on clique sur un clip
      for (const clip of clips) {
        const x1 = (clip.inMs / durationMs) * totalW - scrollRef.current;
        const x2 = (clip.outMs / durationMs) * totalW - scrollRef.current;
        if (x >= x1 - 2 && x <= x2 + 2) {
          const player = (window as unknown as { __player?: { seekTo: (ms: number) => void } }).__player;
          player?.seekTo(clip.inMs);
          return;
        }
      }

      // Sinon seek à la position cliquée
      const player = (window as unknown as { __player?: { seekTo: (ms: number) => void } }).__player;
      player?.seekTo(ms);
    },
    [durationMs, clips]
  );

  // Drag horizontal pour scroller
  const dragRef = useRef<{ startX: number; startScroll: number } | null>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    dragRef.current = { startX: e.clientX, startScroll: scrollRef.current };
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragRef.current || !containerRef.current || !durationMs) return;
      const W = containerRef.current.clientWidth;
      const totalW = W * zoomRef.current;
      const delta = dragRef.current.startX - e.clientX;
      scrollRef.current = Math.max(
        0,
        Math.min(totalW - W, dragRef.current.startScroll + delta)
      );
      lastDrawRef.current.time = -1;
    },
    [durationMs]
  );

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    // Si pas de drag (mouvement < 4px), traiter comme un click
    if (dragRef.current) {
      const moved = Math.abs(e.clientX - dragRef.current.startX);
      if (moved < 4) handleClick(e);
    }
    dragRef.current = null;
  }, [handleClick]);

  if (!isLoaded || !durationMs) return null;

  return (
    <div
      className="border-t border-ink-700 bg-ink-900 relative select-none"
      style={{ height: TIMELINE_HEIGHT }}
    >
      <div
        ref={containerRef}
        className="w-full h-full cursor-crosshair"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { dragRef.current = null; }}
      >
        <canvas ref={canvasRef} className="block" />
      </div>

      {/* Indicateur zoom */}
      <ZoomIndicator zoomRef={zoomRef} />
    </div>
  );
}

/** Petit badge qui affiche le niveau de zoom courant. */
function ZoomIndicator({ zoomRef }: { zoomRef: React.RefObject<number> }) {
  // On le render en dehors du canvas donc il est statique — c'est voulu
  // (évite de re-render le parent à chaque frame juste pour le badge)
  return (
    <div className="absolute bottom-1.5 right-2 pointer-events-none">
      <span className="text-[9px] font-mono text-ink-600">
        scroll pour zoomer
      </span>
    </div>
  );
}
