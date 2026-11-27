import { motion, AnimatePresence } from 'motion/react';
import {
  Compass,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHAPTERS } from '../math/cameraPath';
import { useCinematicStyles } from '../../styles/cinematicStyles';

interface CinematicOverlayProps {
  progress: number;
  isPlaying: boolean;
  exploreMode: boolean;
  audioEnabled: boolean;
  audioHintVisible: boolean;
  isPortrait: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSeek: (p: number) => void;
  onToggleExplore: () => void;
  onToggleAudio: () => void;
}

export function CinematicOverlay({
  progress,
  isPlaying,
  exploreMode,
  audioEnabled,
  audioHintVisible,
  isPortrait,
  onTogglePlay,
  onReplay,
  onSeek,
  onToggleExplore,
  onToggleAudio,
}: CinematicOverlayProps) {
  const moonReveal = Math.min(1, Math.max(0, (progress - 0.78) / 0.14));
  const babyCaptionOpacity =
    progress > 0.31 && progress < 0.56
      ? Math.sin(((progress - 0.31) / 0.25) * Math.PI)
      : 0;

  const classes = useCinematicStyles({ isPortrait });

  // Determine current active chapter index
  let activeChapterIdx = 0;
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (progress >= CHAPTERS[i].progress - 0.06) {
      activeChapterIdx = i;
      break;
    }
  }
  const activeChapter = CHAPTERS[activeChapterIdx];

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between overflow-hidden">
      {/* JSS filmic edge vignette */}
      <div className={classes.vignetteLayer} />

      {/* Top Glass Header */}
      <header
        className="relative z-30 flex items-center justify-between gap-2 px-3 sm:px-6 pt-3 sm:pt-5"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className={`${classes.glassPill} pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-2 max-w-[60vw] sm:max-w-none`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          <div className="truncate">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-amber-100/90 font-medium truncate">
              {exploreMode ? 'Free Drone Orbit' : activeChapter.label}
            </p>
            <p className="hidden sm:block text-[11px] text-slate-200/75 truncate">
              {exploreMode
                ? 'Drag to orbit · Pinch or scroll to zoom'
                : activeChapter.subtitle}
            </p>
          </div>
        </motion.div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleExplore}
            aria-label={exploreMode ? 'Return to cinema flight' : 'Explore meadow freely'}
            className={`${classes.glassPill} flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white/90 hover:text-white active:scale-95 transition cursor-pointer min-h-[40px]`}
          >
            {exploreMode ? (
              <>
                <Film className="w-3.5 h-3.5 text-amber-200" />
                <span className="hidden xs:inline sm:inline">Cinema</span>
              </>
            ) : (
              <>
                <Compass className="w-3.5 h-3.5 text-sky-200" />
                <span className="hidden xs:inline sm:inline">Explore</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute birdsong' : 'Enable birdsong and ambient music'}
            className={`${classes.glassPill} ${
              !audioEnabled && audioHintVisible ? classes.audioPulseRing : ''
            } flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white/90 hover:text-white active:scale-95 transition cursor-pointer min-h-[40px]`}
          >
            {audioEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-200" />
            )}
            <span className="hidden sm:inline">
              {audioEnabled ? 'Birdsong On' : 'Birdsong'}
            </span>
          </button>
        </div>
      </header>

      {/* Center Stage: Audio Tap Hint, Act 2 Caption & Finale Hero Typography */}
      <main className="relative z-30 flex-1 flex flex-col items-center justify-center pointer-events-none px-4">
        <AnimatePresence>
          {audioHintVisible && !audioEnabled && progress < 0.25 && (
            <motion.button
              type="button"
              onClick={onToggleAudio}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.6 }}
              className={`${classes.glassPill} pointer-events-auto mb-auto mt-3 rounded-full px-4 py-1.5 text-[11px] sm:text-xs tracking-wider text-amber-100/95 cursor-pointer`}
            >
              Tap anywhere to hear birds chirping &amp; meadow breeze
            </motion.button>
          )}
        </AnimatePresence>

        {/* Act 2 Drone Reveal Whisper */}
        <AnimatePresence>
          {babyCaptionOpacity > 0.08 && !exploreMode && (
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: babyCaptionOpacity * 0.92, y: 0 }}
              exit={{ opacity: 0 }}
              className="font-editorial italic text-center text-base sm:text-xl text-amber-50/95 tracking-wide drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] mt-auto mb-4"
            >
              Written in white roses &amp; crimson tulips across our valley
            </motion.p>
          )}
        </AnimatePresence>

        {/* Finale Hero Text: MY DEAR BABY SHRADDHA */}
        <AnimatePresence>
          {moonReveal > 0.05 && !exploreMode && (
            <motion.div
              key="hero-finale"
              initial={{ opacity: 0, y: 26, scale: 0.96 }}
              animate={{
                opacity: moonReveal,
                y: isPortrait ? 56 : 74,
                scale: 1,
              }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              className={classes.heroTitleShell}
            >
              <div className="rounded-3xl bg-slate-950/28 backdrop-blur-[4px] px-4 py-4 sm:px-8 sm:py-5 border border-white/12">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.34em] text-amber-200/90 mb-2 font-medium">
                  Look At The Moon — This Is Literally You
                </p>

                <h1 className={classes.heroDisplayTitle}>
                  MY DEAR BABY SHRADDHA
                </h1>

                <div className={classes.heroDivider} />

                <p className="font-editorial italic text-sm sm:text-lg text-slate-100/92 leading-relaxed max-w-md mx-auto">
                  Even the full moon borrows its glow from your grace — every petal, every peak, every star belongs to you.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Cinematic Timeline & Chapter Navigation */}
      <footer
        className="relative z-30 px-3 sm:px-6 pb-3 sm:pb-5 flex flex-col items-center gap-2"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div
          className={`${classes.glassPill} pointer-events-auto w-full max-w-xl rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2`}
        >
          {/* Scrubber + Play/Replay Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause flight' : 'Play flight'}
              className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white transition active:scale-95 cursor-pointer shrink-0"
            >
              {isPlaying && !exploreMode ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 translate-x-[1px]" />
              )}
            </button>

            <div className="relative flex-1 flex items-center">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => onSeek(Number(e.target.value) / 1000)}
                aria-label="Flight timeline"
                className="w-full h-1.5 appearance-none rounded-full bg-white/20 accent-amber-200 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay from start"
              className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white transition active:scale-95 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 4-Act Chapter Pills */}
          <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
            {CHAPTERS.map((ch, idx) => {
              const isActive = !exploreMode && activeChapterIdx === idx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSeek(ch.progress)}
                  className={`rounded-xl px-1.5 py-1.5 text-[10px] sm:text-xs font-medium transition cursor-pointer truncate ${
                    isActive
                      ? 'bg-amber-100/22 text-amber-100 border border-amber-200/40 shadow-sm'
                      : 'text-slate-300/75 hover:text-white hover:bg-white/8 border border-transparent'
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
