import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * V1 SPOTTING — LOGO
 *
 * The mark is drawn inline so it inherits `currentColor` and therefore works
 * unchanged on the black canvas and on the bone editorial bands.
 *
 * ── Swapping in the official artwork ───────────────────────────────────────
 * Replace the <path> geometry inside <LogoMark /> with the paths from the
 * official V1 Spotting SVG (keep `fill="currentColor"` and the 0 0 66 64
 * viewBox, or update the viewBox to match the supplied artwork).
 * Also replace the two static files used for favicons / social cards:
 *   public/brand/v1-spotting-mark.svg
 *   public/brand/v1-spotting-lockup.svg
 * Nothing else in the codebase needs to change.
 * ------------------------------------------------------------------------ */

type LogoMarkProps = {
  className?: string;
  /** Rendered as an accessible image instead of a decorative one. */
  title?: string;
};

export function LogoMark({ className, title }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 66 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cn('h-8 w-auto', className)}
    >
      {title ? <title>{title}</title> : null}
      {/* V */}
      <path
        d="M6 12h10l8 30 8-30h10L29 52h-10L6 12Z"
        fill="currentColor"
      />
      {/* 1 */}
      <path
        d="M44 18l7-6h9v40h-9V21l-7 3v-6Z"
        fill="currentColor"
      />
    </svg>
  );
}

type LogoProps = {
  className?: string;
  /** Show the "V1 SPOTTING" wordmark next to the mark. */
  withWordmark?: boolean;
  /** Size of the mark. The wordmark scales with it. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
};

const markSize = {
  sm: 'h-6',
  md: 'h-8',
  lg: 'h-11',
  xl: 'h-16 sm:h-20',
} as const;

const wordSize = {
  sm: 'text-[0.8125rem] tracking-[0.2em]',
  md: 'text-sm tracking-[0.2em]',
  lg: 'text-lg tracking-[0.2em]',
  xl: 'text-2xl sm:text-3xl tracking-[0.22em]',
} as const;

/**
 * The full lockup. Renders a single accessible name so screen readers announce
 * "V1 Spotting" once rather than reading the mark and the wordmark separately.
 */
export function Logo({ className, withWordmark = true, size = 'md' }: LogoProps) {
  return (
    <span
      className={cn('inline-flex items-center gap-2.5 sm:gap-3', className)}
      aria-label="V1 Spotting"
      role="img"
    >
      <LogoMark className={cn(markSize[size], 'w-auto shrink-0')} />
      {withWordmark ? (
        <span
          aria-hidden="true"
          className={cn(
            'font-semibold whitespace-nowrap uppercase',
            wordSize[size]
          )}
        >
          V1 Spotting
        </span>
      ) : null}
    </span>
  );
}
