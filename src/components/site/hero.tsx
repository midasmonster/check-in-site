import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { AviationMotion, DeltaMark } from '@/components/site/aviation-motion';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/lib/site';
import { formatDate } from '@/lib/utils';

type HeroProps = {
  /** ISO timestamp of the last successful Instagram sync, if any. */
  lastSyncAt?: string | null;
  postCount?: number;
};

/**
 * The homepage hero.
 *
 * Type-led, not image-led: no stock aviation photography, no gradient wash.
 * The right-hand readout panel is the aviation-instrument detail that keeps it
 * from reading as a generic SaaS hero.
 */
export function Hero({ lastSyncAt, postCount = 0 }: HeroProps) {
  const readout: { label: string; value: string }[] = [
    { label: 'Callsign', value: 'V1 SPOTTING' },
    { label: 'Discipline', value: 'Spotting / Photography' },
    { label: 'Field', value: 'Airports, airshows, ramps' },
    { label: 'Feed', value: siteConfig.instagram.display },
    {
      label: 'Frames online',
      value: postCount > 0 ? String(postCount).padStart(3, '0') : '—',
    },
    {
      label: 'Last sync',
      value: lastSyncAt ? formatDate(lastSyncAt) : 'Awaiting first sync',
    },
  ];

  return (
    <section className="relative isolate overflow-hidden bg-ink-950 pt-[calc(var(--header-h)+3rem)] pb-20 sm:pb-28 lg:pt-[calc(var(--header-h)+6rem)] lg:pb-36">
      <AviationMotion />
      <div
        aria-hidden="true"
        className="decorative absolute inset-0 -z-10 grid-field opacity-70 [mask-image:radial-gradient(80%_65%_at_35%_35%,black,transparent)]"
      />

      <div className="container-page">
        <div className="grid items-end gap-14 lg:grid-cols-12 lg:gap-10">
          {/* Type column ------------------------------------------------ */}
          <div className="lg:col-span-7 xl:col-span-7">
            <div className="animate-rise text-bone">
              <Logo size="lg" withWordmark={false} />
            </div>

            <p className="eyebrow mt-8 flex animate-rise items-center gap-3 text-ink-400 [animation-delay:60ms]">
              <DeltaMark className="text-ink-500" />
              Aviation spotting &amp; photography community
            </p>

            <h1 className="mt-6 animate-rise text-display-sm font-semibold text-bone [animation-delay:120ms] sm:text-display-md lg:text-display-lg">
              Where Aviation
              <br />
              Meets Community.
            </h1>

            <p className="mt-8 max-w-xl animate-rise text-base leading-relaxed text-ink-300 [animation-delay:200ms] sm:text-lg">
              V1 Spotting is a community of plane spotters, aviation
              photographers and enthusiasts. We share the aircraft we chase, the
              airports we work, and the frames we come home with — and we help
              each other get better at all three.
            </p>

            <div className="mt-10 flex animate-rise flex-col gap-3 [animation-delay:260ms] sm:flex-row">
              <Button asChild size="lg">
                <Link href="/apply">Apply to Join</Link>
              </Button>

              <Button asChild size="lg" variant="outline">
                <a
                  href={siteConfig.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer me"
                >
                  <InstagramIcon className="size-4" />
                  Follow {siteConfig.instagram.display}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </Button>
            </div>
          </div>

          {/* Readout panel ---------------------------------------------- */}
          <div className="animate-rise lg:col-span-5 [animation-delay:340ms] xl:col-span-4 xl:col-start-9">
            <div className="rounded-xs border border-ink-50/12 bg-ink-925/80 backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-ink-50/10 px-5 py-3.5">
                <span className="eyebrow text-ink-500">Status</span>
                <span className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.16em] text-ink-300 uppercase">
                  <span
                    aria-hidden="true"
                    className="size-1.5 animate-pulse-dot rounded-full bg-status-approved"
                  />
                  Active
                </span>
              </div>

              <dl className="divide-y divide-ink-50/8">
                {readout.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-baseline justify-between gap-4 px-5 py-3.5"
                  >
                    <dt className="font-mono text-[0.625rem] tracking-[0.16em] text-ink-500 uppercase">
                      {row.label}
                    </dt>
                    <dd className="text-right font-mono text-[0.75rem] text-ink-150 tabular-nums">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
