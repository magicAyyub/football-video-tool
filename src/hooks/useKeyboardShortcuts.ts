import { useEffect } from "react";
import { useVideoStore } from "../stores/videoStore";
import type { PlayerControls } from "../components/VideoPlayer";

export function useKeyboardShortcuts() {
  const markIn = useVideoStore((s) => s.markIn);
  const markOut = useVideoStore((s) => s.markOut);
  const openClipForm = useVideoStore((s) => s.openClipForm);
  const isLoaded = useVideoStore((s) => s.isLoaded);
  const isCreatingClip = useVideoStore((s) => s.isCreatingClip);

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

      // Si le modal est ouvert, laisser Enter géré par le formulaire
      if (isCreatingClip) return;

      if (!isLoaded) return;

      const player = (window as unknown as { __player?: PlayerControls }).__player;
      if (!player) return;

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
        case "Enter":
          openClipForm();
          break;
        default:
          handled = false;
      }

      if (handled) e.preventDefault();
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isLoaded, isCreatingClip, markIn, markOut, openClipForm]);
}
