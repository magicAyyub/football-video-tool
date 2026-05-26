/**
 * Système de toasts léger, sans dépendance.
 * Usage :
 *   const { toast } = useToast()
 *   toast.success("Clip créé")
 *   toast.error("Erreur export")
 *   toast.info("3 clips exportés")
 */

import { create } from "zustand";
import { useEffect, useRef } from "react";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
  duration?: number; // ms, défaut 3000
}

interface ToastStore {
  toasts: Toast[];
  add: (toast: Omit<Toast, "id">) => void;
  remove: (id: string) => void;
}

const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  add: (toast) => {
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      toast.duration ?? 3000
    );
  },
  remove: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function useToast() {
  const add = useToastStore((s) => s.add);
  return {
    toast: {
      success: (message: string, duration?: number) =>
        add({ message, variant: "success", duration }),
      error: (message: string, duration?: number) =>
        add({ message, variant: "error", duration: duration ?? 5000 }),
      info: (message: string, duration?: number) =>
        add({ message, variant: "info", duration }),
      warning: (message: string, duration?: number) =>
        add({ message, variant: "warning", duration }),
    },
  };
}

// ─── Composant d'affichage ────────────────────────────────────────────────────

const icons: Record<ToastVariant, JSX.Element> = {
  success: (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
      <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  error: (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
      <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  info: (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 7v5M8 5.5v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  warning: (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
      <path d="M8 2L1.5 13h13L8 2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6v4M8 11.5v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
};

const styles: Record<ToastVariant, string> = {
  success: "border-pitch-500/30 bg-pitch-500/10 text-pitch-400",
  error: "border-ember-500/30 bg-ember-500/10 text-ember-400",
  info: "border-electric-500/30 bg-electric-500/10 text-electric-300",
  warning: "border-flare-500/30 bg-flare-500/10 text-flare-400",
};

function ToastItem({ toast }: { toast: Toast }) {
  const remove = useToastStore((s) => s.remove);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.style.opacity = "1";
      el.style.transform = "translateY(0) scale(1)";
    });
  }, []);

  return (
    <div
      ref={ref}
      style={{
        opacity: 0,
        transform: "translateY(8px) scale(0.97)",
        transition: "opacity 200ms ease, transform 200ms cubic-bezier(0.16,1,0.3,1)",
      }}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg border backdrop-blur-md shadow-xl ${styles[toast.variant]}`}
      style={{
        opacity: 0,
        transform: "translateY(8px) scale(0.97)",
        transition: "opacity 200ms ease, transform 200ms cubic-bezier(0.16,1,0.3,1)",
        background: "rgba(14, 18, 24, 0.92)",
        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
      }}
    >
      <span className="shrink-0">{icons[toast.variant]}</span>
      <span className="text-[13px] font-medium text-ink-100">{toast.message}</span>
      <button
        type="button"
        onClick={() => remove(toast.id)}
        className="ml-2 shrink-0 text-ink-500 hover:text-ink-200 transition-colors"
      >
        <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
          <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-16 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} />
        </div>
      ))}
    </div>
  );
}
