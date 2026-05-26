import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { useVideoStore } from "../stores/videoStore";

interface VideoUrl {
  url: string;
  id: string;
}

interface EmptyStateProps {
  onOpenLibrary: () => void;
}

export default function EmptyState({ onOpenLibrary }: EmptyStateProps) {
  const setVideoSrc = useVideoStore((s) => s.setVideoSrc);

  const handleOpenFile = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Vidéo",
            extensions: ["mp4", "mkv", "mov", "avi", "webm", "m4v"],
          },
        ],
      });
      if (typeof selected === "string") {
        const result = await invoke<VideoUrl>("register_video_file", {
          path: selected,
        });
        const fileName = selected.split(/[/\\]/).pop() ?? "video";
        setVideoSrc(result.url, fileName, selected);
      }
    } catch (err) {
      console.error("[EmptyState] erreur ouverture :", err);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center px-8 relative overflow-hidden bg-ink-900">
      {/* Atmosphère : gradient mesh subtil en fond */}
      <div className="absolute inset-0 opacity-40 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[40rem] h-[40rem] bg-electric-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[30rem] h-[30rem] bg-pitch-500/5 rounded-full blur-[100px]" />
      </div>

      {/* Pattern grid très subtil */}
      <div
        className="absolute inset-0 opacity-[0.025] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative max-w-3xl w-full animate-fade-in">
        {/* Hero zone */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 h-7 mb-6 rounded-full bg-ink-800 border border-ink-600">
            <div className="w-1.5 h-1.5 rounded-full bg-electric-400 animate-pulse-soft" />
            <span className="text-[11px] font-mono uppercase tracking-tracked text-ink-300">
              En attente
            </span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-ink-50 mb-3">
            Chargez un match pour commencer
          </h1>
          <p className="text-[15px] text-ink-300 max-w-md mx-auto leading-relaxed">
            Importez une vidéo de match local pour naviguer, marquer des
            séquences et préparer votre dataset.
          </p>

          <button
            type="button"
            onClick={handleOpenFile}
            className="btn btn-primary mt-8 h-10 px-5 text-sm"
          >
            <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 3v10M3 8h10"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            Ouvrir une vidéo
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="btn btn-secondary mt-3 h-10 px-5 text-sm"
          >
            <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
              <path
                d="M2 3h4v10H2V3zm5 0h4v10H7V3zm5 0h2v10h-2V3z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            Ou parcourez la bibliothèque
          </button>

          <p className="mt-3 text-[11px] font-mono text-ink-500">
            MP4 · MKV · MOV · AVI · WebM · M4V
          </p>
        </div>

        {/* Raccourcis clavier - présentés comme une vraie ref */}
        <div className="panel p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-ink-400" viewBox="0 0 16 16" fill="none">
                <rect x="1.5" y="3.5" width="13" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
                <path d="M4 7h1M7 7h1M10 7h1M4 10h7" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
              </svg>
              <h3 className="section-label text-ink-200">Raccourcis clavier</h3>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-tracked text-ink-500">
              Étape 1
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-4">
            <ShortcutGroup title="Lecture">
              <ShortcutRow keys={["Espace"]} desc="Play / Pause" />
              <ShortcutRow keys={["1", "2", "3", "4"]} desc="Vitesse 0.25× → 2×" />
            </ShortcutGroup>

            <ShortcutGroup title="Navigation">
              <ShortcutRow keys={["←", "→"]} desc="±1 seconde" />
              <ShortcutRow keys={["⇧", "←"]} desc="±10 secondes" sep="+" extra={["→"]} />
              <ShortcutRow keys={[",", "."]} desc="Frame précédente / suivante" />
            </ShortcutGroup>

            <ShortcutGroup title="Marqueurs" colSpan={2}>
              <div className="flex items-center gap-8">
                <ShortcutRow keys={["I"]} desc="Marker IN" inline />
                <ShortcutRow keys={["O"]} desc="Marker OUT" inline />
              </div>
            </ShortcutGroup>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShortcutGroup({
  title,
  children,
  colSpan,
}: {
  title: string;
  children: React.ReactNode;
  colSpan?: number;
}) {
  return (
    <div className={colSpan === 2 ? "col-span-2 pt-3 border-t border-ink-600" : ""}>
      <div className="text-[10px] font-mono uppercase tracking-tracked-wide text-ink-500 mb-2.5">
        {title}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ShortcutRow({
  keys,
  desc,
  sep,
  extra,
  inline,
}: {
  keys: string[];
  desc: string;
  sep?: string;
  extra?: string[];
  inline?: boolean;
}) {
  return (
    <div className={`flex items-center ${inline ? "gap-2" : "justify-between"}`}>
      <div className="flex items-center gap-1">
        {keys.map((k, i) => (
          <span key={`${k}-${i}`} className="flex items-center gap-1">
            {i > 0 && <span className="text-ink-500 text-[10px]">/</span>}
            <span className="kbd">{k}</span>
          </span>
        ))}
        {sep && <span className="text-ink-500 text-[11px] mx-0.5">{sep}</span>}
        {extra && extra.map((k) => <span key={k} className="kbd">{k}</span>)}
      </div>
      <span className={`text-[12px] text-ink-300 ${inline ? "" : "ml-3"}`}>{desc}</span>
    </div>
  );
}
