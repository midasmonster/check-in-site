import * as React from 'react';
import { cn } from '@/lib/utils';
import { Reveal } from '@/components/ui/reveal';

/**
 * Editorial section scaffolding for the public site.
 *
 * The public pages alternate between the black canvas and bone bands. Passing
 * `tone="light"` flips the surface and every descendant that uses the
 * `surface-light` conventions, so a section is the only place the palette ever
 * switches.
 */

type SectionProps = React.ComponentProps<'section'> & {
  tone?: 'dark' | 'light';
  /** Adds the faint engineering grid behind the content. */
  grid?: boolean;
  bleed?: boolean;
};

export function Section({
  className,
  tone = 'dark',
  grid = false,
  bleed = false,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      className={cn(
        'relative isolate',
        tone === 'light' ? 'surface-light' : 'bg-ink-950 text-ink-100',
        !bleed && 'py-20 sm:py-28 lg:py-36',
        className
      )}
      {...props}
    >
      {grid ? (
        <div
          aria-hidden="true"
          className="decorative absolute inset-0 -z-10 grid-field opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_40%,black,transparent)]"
        />
      ) : null}
      {children}
    </section>
  );
}

type SectionHeadingProps = {
  eyebrow?: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  tone?: 'dark' | 'light';
  align?: 'left' | 'center';
  className?: string;
  /** Renders as h1 on pages where this is the page title. */
  as?: 'h1' | 'h2';
  action?: React.ReactNode;
};

export function SectionHeading({
  eyebrow,
  title,
  lede,
  tone = 'dark',
  align = 'left',
  className,
  as: Tag = 'h2',
  action,
}: SectionHeadingProps) {
  const muted = tone === 'light' ? 'text-ink-500' : 'text-ink-350';
  const strong = tone === 'light' ? 'text-ink-950' : 'text-bone';
  const body = tone === 'light' ? 'text-ink-600' : 'text-ink-300';

  return (
    <div
      className={cn(
        'flex flex-col gap-6 md:flex-row md:items-end md:justify-between',
        className
      )}
    >
      <Reveal className={cn('max-w-3xl', align === 'center' && 'mx-auto text-center')}>
        {eyebrow ? (
          <p className={cn('eyebrow mb-5 flex items-center gap-3', muted)}>
            <span
              aria-hidden="true"
              className={cn(
                'inline-block h-px w-8',
                tone === 'light' ? 'bg-ink-950/25' : 'bg-ink-50/25'
              )}
            />
            {eyebrow}
          </p>
        ) : null}

        <Tag
          className={cn(
            'text-display-xs sm:text-display-sm lg:text-display-md font-semibold',
            strong
          )}
        >
          {title}
        </Tag>

        {lede ? (
          <p className={cn('mt-6 max-w-2xl text-base leading-relaxed sm:text-lg', body)}>
            {lede}
          </p>
        ) : null}
      </Reveal>

      {action ? <Reveal delay={80} className="shrink-0">{action}</Reveal> : null}
    </div>
  );
}
