'use client';

import * as React from 'react';

/**
 * Scroll-triggered reveal.
 *
 * One IntersectionObserver is shared by every instance on the page rather than
 * one per element. The CSS in globals.css owns the actual transition, and the
 * `prefers-reduced-motion` block there disables it entirely - so this component
 * never has to check the media query itself.
 */

let observer: IntersectionObserver | null = null;

function getObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return null;
  }

  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-reveal', 'shown');
        observer?.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
  );

  return observer;
}

type RevealProps = React.ComponentProps<'div'> & {
  /** Stagger, in milliseconds. Keep cumulative delay under ~300ms. */
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'article' | 'header' | 'figure';
};

export function Reveal({
  delay = 0,
  as: Tag = 'div',
  style,
  children,
  ...props
}: RevealProps) {
  const ref = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const io = getObserver();
    if (!io) {
      // No IntersectionObserver: show immediately rather than hide forever.
      node.setAttribute('data-reveal', 'shown');
      return;
    }

    io.observe(node);

    /*
     * Safety valve. The CSS hides these elements until the observer releases
     * them, so anything that stops the observer from ever firing would leave
     * real content permanently invisible. This guarantees that cannot happen:
     * whatever else goes wrong, the content appears.
     */
    const failsafe = window.setTimeout(() => {
      if (node.getAttribute('data-reveal') !== 'shown') {
        node.setAttribute('data-reveal', 'shown');
        io.unobserve(node);
      }
    }, 4000);

    return () => {
      window.clearTimeout(failsafe);
      io.unobserve(node);
    };
  }, []);

  return (
    <Tag
      // @ts-expect-error - one ref shared across the small set of allowed tags
      ref={ref}
      data-reveal=""
      style={{ ...style, '--reveal-delay': `${delay}ms` } as React.CSSProperties}
      {...props}
    >
      {children}
    </Tag>
  );
}
