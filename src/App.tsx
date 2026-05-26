import { useState } from "react";
import TopBar from "./components/TopBar";
import StatusBar from "./components/StatusBar";
import VideoPlayer from "./components/VideoPlayer";
import EmptyState from "./components/EmptyState";
import CreateClipModal from "./components/CreateClipModal";
import ClipsSidebar from "./components/ClipsSidebar";
import ClipsTimeline from "./components/ClipsTimeline";
import LibraryView from "./components/LibraryView";
import { ToastContainer } from "./components/useToast";
import { useVideoStore } from "./stores/videoStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export default function App() {
  const videoSrc = useVideoStore((s) => s.videoSrc);
  const videoFileName = useVideoStore((s) => s.videoFileName);
  const [showLibrary, setShowLibrary] = useState(false);

  useKeyboardShortcuts();

  return (
    <div className="h-screen flex flex-col bg-ink-950 text-ink-100">
      <TopBar onOpenLibrary={() => setShowLibrary(true)} />

      <main className="flex-1 flex overflow-hidden relative min-h-0">
        {videoSrc ? (
          <>
            <div className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 flex items-center justify-center bg-ink-950 p-3 min-h-0">
                <div className="relative w-full h-full">
                  <div className="relative w-full h-full rounded-lg overflow-hidden bg-black ring-1 ring-ink-700/50 shadow-2xl">
                    <VideoPlayer src={videoSrc} fileName={videoFileName} />
                  </div>
                </div>
              </div>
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
      <ToastContainer />

      {showLibrary && <LibraryView onClose={() => setShowLibrary(false)} />}
    </div>
  );
}
