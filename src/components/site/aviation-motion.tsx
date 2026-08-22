import { cn } from '@/lib/utils';

/**
 * Ambient aviation motion.
 *
 * Abstract on purpose: thin radar-style tracks with a delta at the leading
 * edge, crossing the frame slowly. No stock photography, no fake aircraft
 * imagery, nothing that competes with the type.
 *
 * Pure CSS - no JavaScript, no layout cost - and the global
 * `prefers-reduced-motion` rule in globals.css freezes it for anyone who has
 * asked for less movement.
 */

type Track = {
  /** Vertical position as a percentage of the container. */
  top: string;
  /** Animation duration. Slower = further away. */
  duration: string;
  delay: string;
  width: string;
  opacity: string;
  scale: string;
};

const TRACKS: Track[] = [
  { top: '22%', duration: '26s', delay: '0s', width: '18rem', opacity: '0.5', scale: '1' },
  { top: '48%', duration: '38s', delay: '-9s', width: '11rem', opacity: '0.3', scale: '0.72' },
  { top: '71%', duration: '31s', delay: '-19s', width: '14rem', opacity: '0.38', scale: '0.86' },
];

export function AviationMotion({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'decorative absolute inset-0 -z-10 overflow-hidden',
        className
      )}
    >
      {/* Altitude reference lines */}
      <div className="absolute inset-x-0 top-[22%] h-px bg-ink-50/[0.045]" />
      <div className="absolute inset-x-0 top-[48%] h-px bg-ink-50/[0.03]" />
      <div className="absolute inset-x-0 top-[71%] h-px bg-ink-50/[0.035]" />

      {TRACKS.map((track, index) => (
        <div
          key={index}
          className="absolute left-0 flex items-center animate-sweep"
          style={{
            top: track.top,
            width: track.width,
            opacity: track.opacity,
            animationDuration: track.duration,
            animationDelay: track.delay,
            transform: `scale(${track.scale})`,
          }}
        >
          {/* Vapour trail */}
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-ink-50/25 to-ink-50/60" />
          {/* Delta at the leading edge */}
          <svg
            viewBox="0 0 18 10"
            className="ml-[-1px] h-2.5 w-[1.125rem] shrink-0 text-ink-50/70"
          >
            <path d="M0 5 L13 0.6 L11 5 L13 9.4 Z" fill="currentColor" />
            <path d="M13 4.4 L18 5 L13 5.6 Z" fill="currentColor" />
          </svg>
        </div>
      ))}
    </div>
  );
}

/**
 * A single static delta, used as a small typographic ornament next to
 * eyebrows and stat labels.
 */
export function DeltaMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 10"
      aria-hidden="true"
      className={cn('h-2 w-3.5 shrink-0', className)}
    >
      <path d="M0 5 L13 0.6 L11 5 L13 9.4 Z" fill="currentColor" />
      <path d="M13 4.4 L18 5 L13 5.6 Z" fill="currentColor" />
    </svg>
  );
}
