import { useEffect } from "react";
import { useVideoStore } from "../stores/videoStore";
import type { PlayerControls } from "../components/VideoPlayer";

/**
 * Raccourcis clavier de navigation vidéo.
 *
 * Conventions inspirées des outils pro (Premiere, DaVinci, Hudl) :
 * - Espace : play/pause
 * - ←/→ : -1s / +1s
 * - Shift+←/→ : -10s / +10s
 * - , et . : frame précédente / suivante
 * - 1/2/3/4 : vitesse 0.25x / 0.5x / 1x / 2x
 * - I / O : mark in / mark out (étape 2)
 *
 * Désactivé quand le focus est sur un input/textarea pour ne pas
 * perturber la saisie de labels.
 */
export function useKeyboardShortcuts() {
  const markIn = useVideoStore((s) => s.markIn);
  const markOut = useVideoStore((s) => s.markOut);
  const isLoaded = useVideoStore((s) => s.isLoaded);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore si on tape dans un champ
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!isLoaded) return;

      const player = (window as unknown as { __player?: PlayerControls }).__player;
      if (!player) return;

      // On préviendra le default sur les touches que l'on capture
      let handled = true;

      switch (e.key) {
        case " ":
          player.togglePlay();
          break;
        case "ArrowLeft":
          player.seekBy(e.shiftKey ? -10_000 : -1_000);
          break;
        case "ArrowRight":
          player.seekBy(e.shiftKey ? 10_000 : 1_000);
          break;
        case ",":
          player.stepFrame(-1);
          break;
        case ".":
          player.stepFrame(1);
          break;
        case "1":
          player.setPlaybackRate(0.25);
          break;
        case "2":
          player.setPlaybackRate(0.5);
          break;
        case "3":
          player.setPlaybackRate(1);
          break;
        case "4":
          player.setPlaybackRate(2);
          break;
        case "i":
        case "I":
          markIn();
          break;
        case "o":
        case "O":
          markOut();
          break;
        default:
          handled = false;
      }

      if (handled) e.preventDefault();
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isLoaded, markIn, markOut]);
}
