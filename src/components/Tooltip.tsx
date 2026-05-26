/**
 * Tooltip léger, CSS-only pour les positions simples.
 * Usage :
 *   <Tooltip label="Fermer la vidéo">
 *     <button>...</button>
 *   </Tooltip>
 */

import { useRef, useState } from "react";

interface TooltipProps {
  label: string;
  children: React.ReactElement;
  side?: "top" | "bottom" | "left" | "right";
  shortcut?: string; // ex: "Esc", "I", "Enter"
}

export function Tooltip({ label, children, side = "bottom", shortcut }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    timerRef.current = setTimeout(() => setVisible(true), 500);
  };
  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
  };

  const posClasses: Record<string, string> = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-1.5",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-1.5",
    left: "right-full top-1/2 -translate-y-1/2 mr-1.5",
    right: "left-full top-1/2 -translate-y-1/2 ml-1.5",
  };

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {visible && (
        <span
          className={`absolute z-[200] pointer-events-none whitespace-nowrap ${posClasses[side]}`}
          style={{
            animation: "fade-in 120ms ease-out",
          }}
        >
          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-ink-800 border border-ink-600 shadow-xl">
            <span className="text-[11px] font-medium text-ink-100">{label}</span>
            {shortcut && (
              <span className="text-[10px] font-mono text-ink-400 bg-ink-700 border border-ink-600 px-1 py-0.5 rounded">
                {shortcut}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
