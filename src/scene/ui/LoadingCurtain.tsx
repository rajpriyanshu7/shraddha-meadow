import { Component, ReactNode } from 'react';
import { useProgress } from '@react-three/drei';
import { AnimatePresence, motion } from 'motion/react';

export function LoadingCurtain() {
  const { active, progress } = useProgress();
  const isVisible = active && progress < 100;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="meadow-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060917] px-6 text-center pointer-events-none"
        >
          <p className="text-[11px] uppercase tracking-[0.36em] text-amber-200/80 mb-3">
            Preparing Your Valley
          </p>
          <h2 className="font-display-serif text-xl sm:text-2xl tracking-[0.22em] text-amber-50 uppercase mb-6">
            MY DEAR BABY SHRADDHA
          </h2>
          <div className="w-52 sm:w-64 h-[2px] rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-300 via-amber-200 to-sky-200 transition-all duration-300"
              style={{ width: `${Math.max(12, Math.round(progress))}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-slate-300/70 tracking-wider">
            Planting tulips, white roses &amp; spider lilies...
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface BoundaryProps {
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

export class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#060917] px-6 text-center text-white">
          <h1 className="font-display-serif text-2xl tracking-[0.22em] text-amber-100 uppercase mb-3">
            MY DEAR BABY SHRADDHA
          </h1>
          <p className="text-sm text-slate-300 max-w-md">
            Your browser could not initialize 3D WebGL graphics. Please open this page in Chrome or Safari with hardware acceleration enabled.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
