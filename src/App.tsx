import { useCallback, useEffect, useRef, useState } from 'react';
import { MeadowAudioEngine } from './audio/AudioEngine';
import { MeadowScene } from './scene/MeadowScene';
import { CinematicOverlay } from './scene/ui/CinematicOverlay';
import { LoadingCurtain, SceneErrorBoundary } from './scene/ui/LoadingCurtain';

export function App() {
  const progressRef = useRef(0);
  const targetProgressRef = useRef(0);
  const audioRef = useRef<MeadowAudioEngine | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exploreMode, setExploreMode] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [audioHintVisible, setAudioHintVisible] = useState(true);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const isMobile = viewport.width < 768;
  const isPortrait = viewport.height > viewport.width;

  useEffect(() => {
    const engine = new MeadowAudioEngine();
    audioRef.current = engine;

    const handleResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.dispose();
    };
  }, []);

  // Unlock birdsong + meadow breeze automatically on first user gesture anywhere
  const unlockAudioOnFirstGesture = useCallback(async () => {
    if (!audioRef.current || audioRef.current.getActive()) return;
    const active = await audioRef.current.ensureStarted();
    setAudioEnabled(active);
    setAudioHintVisible(false);
  }, []);

  const handleToggleAudio = useCallback(async () => {
    if (!audioRef.current) return;
    const active = await audioRef.current.toggle();
    setAudioEnabled(active);
    setAudioHintVisible(false);
  }, []);

  const handleProgressTick = useCallback((p: number) => {
    setProgress(p);
    audioRef.current?.updateProgress(p);
  }, []);

  const handleReachedEnd = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleTogglePlay = useCallback(() => {
    void unlockAudioOnFirstGesture();
    if (exploreMode) {
      setExploreMode(false);
      setIsPlaying(true);
      return;
    }
    if (targetProgressRef.current >= 0.995) {
      targetProgressRef.current = 0;
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }, [exploreMode, unlockAudioOnFirstGesture]);

  const handleReplay = useCallback(() => {
    void unlockAudioOnFirstGesture();
    setExploreMode(false);
    targetProgressRef.current = 0;
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  }, [unlockAudioOnFirstGesture]);

  const handleSeek = useCallback(
    (nextProgress: number) => {
      void unlockAudioOnFirstGesture();
      setExploreMode(false);
      const clamped = Math.max(0, Math.min(1, nextProgress));
      targetProgressRef.current = clamped;
      setProgress(clamped);
      audioRef.current?.updateProgress(clamped);
    },
    [unlockAudioOnFirstGesture]
  );

  const handleToggleExplore = useCallback(() => {
    void unlockAudioOnFirstGesture();
    setExploreMode((prev) => !prev);
  }, [unlockAudioOnFirstGesture]);

  // Smooth wheel and touch swipe scrubbing when in Cinema Drone mode
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (exploreMode) return;
      const delta = e.deltaY * 0.00032;
      targetProgressRef.current = Math.max(0, Math.min(1, targetProgressRef.current + delta));
    };

    const onTouchStart = (e: TouchEvent) => {
      void unlockAudioOnFirstGesture();
      const target = e.target as HTMLElement | null;
      if (exploreMode || e.touches.length !== 1 || target?.closest('input, button')) {
        touchStartYRef.current = null;
        return;
      }
      touchStartYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (exploreMode || touchStartYRef.current === null || e.touches.length !== 1) return;
      const currentY = e.touches[0].clientY;
      const dy = touchStartYRef.current - currentY;
      touchStartYRef.current = currentY;
      if (Math.abs(dy) > 1) {
        targetProgressRef.current = Math.max(
          0,
          Math.min(1, targetProgressRef.current + dy * 0.00095)
        );
      }
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [exploreMode, unlockAudioOnFirstGesture]);

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden bg-[#050814]"
      onPointerDown={() => void unlockAudioOnFirstGesture()}
    >
      <SceneErrorBoundary>
        <MeadowScene
          progressRef={progressRef}
          targetProgressRef={targetProgressRef}
          isPlaying={isPlaying}
          exploreMode={exploreMode}
          isMobile={isMobile}
          onProgressTick={handleProgressTick}
          onReachedEnd={handleReachedEnd}
        />
      </SceneErrorBoundary>

      <LoadingCurtain />

      <CinematicOverlay
        progress={progress}
        isPlaying={isPlaying}
        exploreMode={exploreMode}
        audioEnabled={audioEnabled}
        audioHintVisible={audioHintVisible}
        isPortrait={isPortrait}
        onTogglePlay={handleTogglePlay}
        onReplay={handleReplay}
        onSeek={handleSeek}
        onToggleExplore={handleToggleExplore}
        onToggleAudio={handleToggleAudio}
      />
    </div>
  );
}

export default App;
