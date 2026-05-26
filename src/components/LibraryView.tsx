import { useEffect, useState } from "react";
import * as db from "../utils/db";
import type { DbMatch, DbClip } from "../utils/db";
import { formatTimecode, formatDuration } from "../utils/format";
import { useVideoStore } from "../stores/videoStore";
import { invoke } from "@tauri-apps/api/core";

interface VideoUrl { url: string; id: string; }

interface Props {
  onClose: () => void;
}

export default function LibraryView({ onClose }: Props) {
  const [matches, setMatches] = useState<DbMatch[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<DbMatch | null>(null);
  const [clips, setClips] = useState<DbClip[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const setVideoSrc = useVideoStore((s) => s.setVideoSrc);

  useEffect(() => {
    db.getAllMatches()
      .then(setMatches)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedMatch) { setClips([]); return; }
    const fn = search.trim()
      ? db.searchClips(selectedMatch.id, search.trim())
      : db.getClipsForMatch(selectedMatch.id);
    fn.then(setClips).catch(console.error);
  }, [selectedMatch, search]);

  const handleOpenMatch = async (match: DbMatch) => {
    try {
      const result = await invoke<VideoUrl>("register_video_file", { path: match.file_path });
      await setVideoSrc(result.url, match.file_name, match.file_path);
      onClose();
    } catch (err) {
      alert(`Impossible d'ouvrir : ${err}`);
    }
  };

  const handleDeleteMatch = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Supprimer ce match et tous ses clips ?")) return;
    await db.deleteMatch(id).catch(console.error);
    setMatches((ms) => ms.filter((m) => m.id !== id));
    if (selectedMatch?.id === id) setSelectedMatch(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex bg-ink-950/95 backdrop-blur-sm">
      {/* Sidebar matchs */}
      <aside className="w-72 shrink-0 border-r border-ink-700 flex flex-col bg-ink-900">
        {/* Header */}
        <div className="px-5 py-4 border-b border-ink-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-electric-400" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="3" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.2" />
              <path d="M5 6.5l4 2-4 2V6.5z" fill="currentColor" />
            </svg>
            <span className="text-[13px] font-semibold text-ink-50">Bibliothèque</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded text-ink-400 hover:text-ink-100 hover:bg-ink-700 transition-colors"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 14 14" fill="none">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Liste des matchs */}
        <div className="flex-1 overflow-y-auto py-2">
          {loading && (
            <div className="px-5 py-4 text-[12px] text-ink-400">Chargement…</div>
          )}
          {!loading && matches.length === 0 && (
            <div className="px-5 py-8 text-center">
              <p className="text-[12px] text-ink-400">Aucun match importé</p>
              <p className="text-[11px] text-ink-500 mt-1">Ouvre une vidéo pour commencer</p>
            </div>
          )}
          {matches.map((match) => (
            <MatchItem
              key={match.id}
              match={match}
              isSelected={selectedMatch?.id === match.id}
              onSelect={() => setSelectedMatch(match)}
              onOpen={() => handleOpenMatch(match)}
              onDelete={(e) => handleDeleteMatch(match.id, e)}
            />
          ))}
        </div>
      </aside>

      {/* Zone principale : clips du match sélectionné */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {!selectedMatch ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-ink-800 border border-ink-700 flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5 text-ink-500" viewBox="0 0 20 20" fill="none">
                  <path d="M4 6h12M4 10h8M4 14h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <p className="text-[13px] text-ink-400">Sélectionne un match</p>
              <p className="text-[11px] text-ink-500 mt-1">pour voir ses clips</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header match sélectionné */}
            <div className="px-6 py-4 border-b border-ink-700 flex items-center justify-between">
              <div>
                <h2 className="text-[14px] font-semibold text-ink-50 truncate max-w-lg">
                  {selectedMatch.file_name}
                </h2>
                <p className="text-[11px] font-mono text-ink-400 mt-0.5">
                  {clips.length} clip{clips.length !== 1 ? "s" : ""}
                  {selectedMatch.duration_ms > 0 && (
                    <> · {formatTimecode(selectedMatch.duration_ms, false)}</>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleOpenMatch(selectedMatch)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-electric-500 hover:bg-electric-400 text-[12px] font-medium text-white transition-colors"
              >
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                  <path d="M3 2.5l6 3.5-6 3.5V2.5z" fill="currentColor" />
                </svg>
                Ouvrir le match
              </button>
            </div>

            {/* Barre de recherche */}
            <div className="px-6 py-3 border-b border-ink-700/60">
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-500" viewBox="0 0 14 14" fill="none">
                  <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M9 9l3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher par label ou notes…"
                  className="w-full pl-8 pr-3 py-2 rounded-md bg-ink-800 border border-ink-600 text-[12px] text-ink-100 placeholder:text-ink-500 focus:outline-none focus:border-electric-500 transition-colors"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-100"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                      <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Liste clips */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {clips.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-[12px] text-ink-400">
                    {search ? "Aucun clip correspondant" : "Aucun clip enregistré"}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {clips.map((clip, i) => (
                    <ClipCard key={clip.id} clip={clip} number={i + 1} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function MatchItem({
  match, isSelected, onSelect, onOpen, onDelete,
}: {
  match: DbMatch;
  isSelected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const date = new Date(match.created_at).toLocaleDateString("fr-FR", {
    day: "2-digit", month: "short", year: "numeric",
  });

  return (
    <div
      onClick={onSelect}
      className={`group mx-2 mb-1 rounded-lg px-3 py-2.5 cursor-pointer transition-all border ${
        isSelected
          ? "bg-electric-500/10 border-electric-500/30"
          : "border-transparent hover:bg-ink-800 hover:border-ink-700"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[12px] font-medium truncate ${isSelected ? "text-electric-200" : "text-ink-100"}`}>
          {match.file_name}
        </p>
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpen(); }}
            className="w-5 h-5 flex items-center justify-center rounded text-ink-400 hover:text-electric-300 transition-colors"
            title="Ouvrir"
          >
            <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
              <path d="M2.5 2.5l7 3.5-7 3.5V2.5z" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="w-5 h-5 flex items-center justify-center rounded text-ink-400 hover:text-ember-400 transition-colors"
            title="Supprimer"
          >
            <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
              <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      <p className="text-[10px] font-mono text-ink-500 mt-0.5">
        {date}
        {match.duration_ms > 0 && <> · {formatTimecode(match.duration_ms, false)}</>}
      </p>
    </div>
  );
}

function ClipCard({ clip, number }: { clip: DbClip; number: number }) {
  const duration = clip.out_ms - clip.in_ms;
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-800/60 px-3 py-2.5 hover:border-ink-600 hover:bg-ink-800 transition-all">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[9px] font-mono text-ink-500 shrink-0">#{number}</span>
          <span className="text-[12px] font-medium text-ink-100 truncate">{clip.label}</span>
        </div>
        <span className="shrink-0 text-[10px] font-mono tabular-nums text-electric-300 bg-electric-500/10 px-1.5 py-0.5 rounded">
          {formatDuration(duration)}
        </span>
      </div>
      <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums text-ink-500">
        <span className="text-pitch-500 font-bold">I</span>
        <span>{formatTimecode(clip.in_ms, false)}</span>
        <span className="mx-1">→</span>
        <span className="text-ember-500 font-bold">O</span>
        <span>{formatTimecode(clip.out_ms, false)}</span>
      </div>
      {clip.notes && (
        <p className="mt-1.5 text-[11px] text-ink-400 line-clamp-2">{clip.notes}</p>
      )}
    </div>
  );
}
