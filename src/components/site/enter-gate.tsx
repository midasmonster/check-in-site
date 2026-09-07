'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { AviationMotion } from '@/components/site/aviation-motion';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/lib/site';
import { cn } from '@/lib/utils';

const SESSION_KEY = 'v1s.entered';

/**
 * The first-impression curtain.
 *
 * Rendered above the homepage, which is already fully present in the DOM
 * underneath - so crawlers, screen readers with JavaScript disabled and
 * anyone who dismisses it immediately all reach the real content. It shows
 * once per browsing session.
 *
 * Dismissed by the CTA, by Escape, or by any scroll gesture. There is no way
 * to get stuck behind it, and `@media (scripting: none)` in globals.css
 * removes it entirely when JavaScript never runs.
 */
export function EnterGate() {
  const [state, setState] = React.useState<'open' | 'leaving' | 'closed'>('open');
  const exploreRef = React.useRef<HTMLButtonElement>(null);

  // Runs before paint after hydration: skip the curtain for a visitor who has
  // already been through it in this session.
  // Reading browser-only storage on mount is the one case this rule has no
  // alternative for: a lazy useState initialiser cannot be used because the
  // server render has no sessionStorage and the two would disagree, producing
  // a hydration mismatch. This runs exactly once, on mount, and never again.
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useLayoutEffect(() => {
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
        setState('closed');
      }
    } catch {
      // Private mode / storage disabled: just show the curtain.
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const dismiss = React.useCallback(() => {
    setState((current) => (current === 'open' ? 'leaving' : current));
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* non-fatal */
    }
  }, []);

  React.useEffect(() => {
    if (state !== 'open') return;

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    exploreRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const onGesture = () => dismiss();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onGesture, { passive: true, once: true });
    window.addEventListener('touchmove', onGesture, { passive: true, once: true });

    return () => {
      body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onGesture);
      window.removeEventListener('touchmove', onGesture);
    };
  }, [state, dismiss]);

  // Unmount after the lift finishes, and hand focus to the page content.
  React.useEffect(() => {
    if (state !== 'leaving') return;

    const timer = window.setTimeout(() => {
      setState('closed');
      document.getElementById('main')?.focus({ preventScroll: true });
    }, 520);

    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === 'closed') return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${siteConfig.name}`}
      data-state={state}
      className={cn(
        'enter-gate fixed inset-0 z-60 flex flex-col overflow-hidden bg-ink-950',
        'transition-[opacity,transform] duration-500 ease-[var(--ease-in-out-quart)]',
        state === 'leaving'
          ? 'pointer-events-none -translate-y-3 opacity-0'
          : 'translate-y-0 opacity-100'
      )}
    >
      <AviationMotion />
      <div
        aria-hidden="true"
        className="decorative absolute inset-0 -z-10 grid-field opacity-70 [mask-image:radial-gradient(75%_60%_at_50%_45%,black,transparent)]"
      />

      {/* Top rail ------------------------------------------------------- */}
      <div className="container-page flex h-[var(--header-h)] shrink-0 items-center justify-between">
        <span className="eyebrow text-ink-500">Est. for the avgeeks</span>
        <a
          href={siteConfig.instagram.url}
          target="_blank"
          rel="noopener noreferrer me"
          className="group inline-flex items-center gap-2 rounded-xs px-2 py-2 font-mono text-[0.6875rem] tracking-[0.16em] text-ink-400 uppercase transition-colors duration-200 hover:text-bone"
        >
          <InstagramIcon className="size-3.5" />
          {siteConfig.instagram.display}
          <ArrowUpRight
            className="size-3 transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px"
            aria-hidden="true"
          />
        </a>
      </div>

      {/* Centre --------------------------------------------------------- */}
      <div className="container-page flex flex-1 flex-col items-center justify-center pb-10 text-center">
        <div className="animate-scale-in text-bone [animation-delay:60ms]">
          <Logo size="xl" withWordmark={false} />
        </div>

        <h1 className="mt-8 animate-rise text-display-sm font-semibold text-bone uppercase [animation-delay:140ms] sm:text-display-md lg:text-display-lg">
          V1 Spotting
        </h1>

        <p className="mt-6 max-w-xl animate-rise text-balance text-base leading-relaxed text-ink-300 [animation-delay:220ms] sm:text-lg">
          Aviation spotting and photography, taken seriously. We chase aircraft,
          light, and the moment the two meet.
        </p>

        <div className="mt-10 flex w-full max-w-md animate-rise flex-col gap-3 [animation-delay:300ms] sm:w-auto sm:max-w-none sm:flex-row sm:gap-3">
          <Button
            ref={exploreRef}
            size="lg"
            onClick={dismiss}
            className="w-full sm:w-auto"
          >
            Explore V1 Spotting
          </Button>

          <Button
            asChild
            size="lg"
            variant="outline"
            className="w-full sm:w-auto"
          >
            <Link href="/apply" onClick={dismiss}>
              Apply to Join
            </Link>
          </Button>

          <Button
            asChild
            size="lg"
            variant="ghost"
            className="w-full border border-transparent sm:w-auto"
          >
            <a
              href={siteConfig.instagram.url}
              target="_blank"
              rel="noopener noreferrer me"
            >
              <InstagramIcon className="size-4" />
              {siteConfig.instagram.display}
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Bottom rail ---------------------------------------------------- */}
      <button
        type="button"
        onClick={dismiss}
        className="group container-page flex shrink-0 items-center justify-center gap-3 pb-8 text-ink-500 transition-colors duration-200 hover:text-ink-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
      >
        <span className="font-mono text-[0.625rem] tracking-[0.22em] uppercase">
          Enter
        </span>
        <ArrowDown
          className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
