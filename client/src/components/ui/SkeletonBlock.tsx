import { useReducedMotion } from '../../hooks/useReducedMotion';

interface SkeletonBlockProps {
  /** Tailwind classes for width, height, etc. */
  className?: string;
  /** Override border-radius — e.g. 'rounded-full', 'rounded-xl' */
  rounded?: string;
}

/**
 * Animated placeholder that mimics the shape of loading content.
 * Uses a shimmer sweep animation normally; falls back to a simple
 * opacity pulse when the user prefers reduced motion.
 */
export default function SkeletonBlock({ className = '', rounded = 'rounded-xl' }: SkeletonBlockProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className={`${rounded} ${className} ${
        reducedMotion
          ? 'animate-pulse opacity-40'
          : 'animate-pulse-skeleton'
      }`}
      style={{
        background: reducedMotion
          ? 'rgba(255,255,255,0.08)'
          : 'linear-gradient(90deg, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.12) 50%, rgba(255,255,255,0.05) 75%)',
        backgroundSize: reducedMotion ? 'auto' : '200% 100%',
      }}
      aria-hidden="true"
    />
  );
}
