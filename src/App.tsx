import { useState } from "react";
import TopBar from "./components/TopBar";
import StatusBar from "./components/StatusBar";
import VideoPlayer from "./components/VideoPlayer";
import EmptyState from "./components/EmptyState";
import CreateClipModal from "./components/CreateClipModal";
import ClipsSidebar from "./components/ClipsSidebar";
import ClipsTimeline from "./components/ClipsTimeline";
import LibraryView from "./components/LibraryView";
import { useVideoStore } from "./stores/videoStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export default function App() {
  const videoSrc = useVideoStore((s) => s.videoSrc);
  const videoFileName = useVideoStore((s) => s.videoFileName);
  const [showLibrary, setShowLibrary] = useState(false);

  useKeyboardShortcuts();

  return (
    <div className="h-screen flex flex-col bg-ink-900 text-ink-100">
      <TopBar onOpenLibrary={() => setShowLibrary(true)} />

      <main className="flex-1 flex overflow-hidden relative min-h-0">
        {videoSrc ? (
          <>
            <div className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 flex items-center justify-center bg-ink-950 p-4 min-h-0">
                <div className="relative w-full h-full max-w-full max-h-full">
                  <div className="absolute -inset-px rounded-lg bg-gradient-to-b from-ink-700 to-ink-800 opacity-40 blur-sm" />
                  <div className="relative w-full h-full rounded-md overflow-hidden bg-ink-950 ring-1 ring-ink-700 shadow-2xl">
                    <VideoPlayer src={videoSrc} fileName={videoFileName} />
                  </div>
                </div>
              </div>

              {/* Timeline sous la vidéo */}
              <ClipsTimeline />
            </div>

            <ClipsSidebar />
          </>
        ) : (
          <EmptyState onOpenLibrary={() => setShowLibrary(true)} />
        )}
      </main>

      <StatusBar />

      <CreateClipModal />

      {showLibrary && <LibraryView onClose={() => setShowLibrary(false)} />}
    </div>
  );
}
