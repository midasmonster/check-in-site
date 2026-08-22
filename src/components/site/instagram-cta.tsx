import { ArrowUpRight } from 'lucide-react';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { Reveal } from '@/components/ui/reveal';
import { siteConfig } from '@/lib/site';

/**
 * Dedicated follow band. Bone surface so it reads as a distinct destination
 * rather than another dark section, and the whole block is one large target.
 */
export function InstagramCta() {
  return (
    <section className="surface-light py-20 sm:py-24">
      <div className="container-page">
        <Reveal>
          <a
            href={siteConfig.instagram.url}
            target="_blank"
            rel="noopener noreferrer me"
            className="group flex flex-col gap-8 rounded-xs border border-ink-950/12 p-8 transition-[border-color,background-color] duration-300 hover:border-ink-950/30 hover:bg-ink-950/[0.035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950 sm:p-12 lg:flex-row lg:items-center lg:justify-between lg:gap-12"
          >
            <div>
              <p className="eyebrow flex items-center gap-3 text-ink-500">
                <InstagramIcon className="size-4" />
                Official account
              </p>

              <p className="mt-5 text-display-xs font-semibold text-ink-950 sm:text-display-sm lg:text-display-md">
                {siteConfig.instagram.display}
              </p>

              <p className="mt-5 max-w-lg text-[0.9375rem] leading-relaxed text-ink-600 sm:text-base">
                Every frame, every movement, every trip. Follow the official V1
                Spotting account for the work as it happens.
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center gap-3 rounded-xs bg-ink-950 px-7 py-4 text-[0.9375rem] font-medium text-bone transition-transform duration-300 ease-[var(--ease-out-quint)] group-hover:translate-x-1">
              Follow on Instagram
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Reveal>
      </div>
    </section>
  );
}
