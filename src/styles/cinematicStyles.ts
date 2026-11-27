import { createUseStyles } from 'react-jss';

export interface CinematicStyleProps {
  isPortrait: boolean;
}

export const useCinematicStyles = createUseStyles({
  '@keyframes moonShimmer': {
    '0%': { backgroundPosition: '0% 50%' },
    '50%': { backgroundPosition: '100% 50%' },
    '100%': { backgroundPosition: '0% 50%' },
  },
  '@keyframes softPulse': {
    '0%, 100%': { opacity: 0.72, transform: 'scale(1)' },
    '50%': { opacity: 1, transform: 'scale(1.035)' },
  },
  vignetteLayer: {
    position: 'fixed',
    inset: 0,
    pointerEvents: 'none',
    background:
      'radial-gradient(ellipse at center, rgba(5,8,20,0) 56%, rgba(4,7,18,0.42) 86%, rgba(3,5,12,0.72) 100%)',
    transition: 'opacity 600ms ease',
    zIndex: 10,
  },
  heroTitleShell: ({ isPortrait }: CinematicStyleProps) => ({
    position: 'relative',
    textAlign: 'center',
    paddingLeft: isPortrait ? '1rem' : '2rem',
    paddingRight: isPortrait ? '1rem' : '2rem',
    maxWidth: isPortrait ? '94vw' : '82vw',
    margin: '0 auto',
    filter: 'drop-shadow(0 6px 28px rgba(4, 8, 24, 0.85))',
  }),
  heroDisplayTitle: ({ isPortrait }: CinematicStyleProps) => ({
    fontFamily: '"Cinzel", "Cormorant Garamond", Georgia, serif',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: isPortrait ? '0.16em' : '0.24em',
    lineHeight: isPortrait ? 1.24 : 1.15,
    fontSize: isPortrait ? 'clamp(1.45rem, 6.4vw, 2.35rem)' : 'clamp(2rem, 4.2vw, 3.85rem)',
    background:
      'linear-gradient(120deg, #fffaf0 0%, #fde6c4 28%, #ffffff 52%, #dbeafe 76%, #fffaf0 100%)',
    backgroundSize: '240% 240%',
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    animation: '$moonShimmer 9s ease-in-out infinite',
    textShadow: '0 0 32px rgba(253, 230, 196, 0.25)',
  }),
  heroDivider: {
    width: 'min(180px, 42vw)',
    height: '1px',
    margin: '0.85rem auto',
    background:
      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(253,230,196,0.85) 50%, rgba(255,255,255,0) 100%)',
  },
  glassPill: {
    backdropFilter: 'blur(14px) saturate(150%)',
    WebkitBackdropFilter: 'blur(14px) saturate(150%)',
    background: 'rgba(9, 14, 30, 0.44)',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    boxShadow: '0 10px 32px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
  },
  audioPulseRing: {
    animation: '$softPulse 2.8s ease-in-out infinite',
  },
});
