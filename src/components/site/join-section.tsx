import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/ui/reveal';
import { Button } from '@/components/ui/button';
import { AviationMotion } from '@/components/site/aviation-motion';

const STEPS = [
  { step: '01', label: 'Tell us who you are', detail: 'Name, email, handle, where you spot.' },
  { step: '02', label: 'Tell us how you shoot', detail: 'Experience, home airport, gear.' },
  { step: '03', label: 'Tell us why', detail: 'What you want from it, what you bring.' },
  { step: '04', label: 'Accept the rules', detail: 'Safety, credit, conduct. Then submit.' },
];

/** "Ready for takeoff?" - the primary conversion moment on the homepage. */
export function JoinSection() {
  return (
    <section
      id="join"
      className="relative isolate overflow-hidden border-y border-ink-50/10 bg-ink-950 py-24 sm:py-32 lg:py-40"
    >
      <AviationMotion />

      <div className="container-page">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <Reveal>
              <p className="eyebrow text-ink-500">Membership</p>

              <h2 className="mt-6 text-display-sm font-semibold text-bone sm:text-display-md lg:text-display-lg">
                Ready for takeoff?
              </h2>

              <p className="mt-7 max-w-lg text-base leading-relaxed text-ink-300 sm:text-lg">
                Membership is by application. It takes a few minutes, it is read
                by a real person, and you will get a reference number so you can
                check where it stands at any time.
              </p>

              <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href="/apply">
                    Apply to Join V1 Spotting
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>

                <Button asChild size="lg" variant="ghost">
                  <Link href="/application-status">Check application status</Link>
                </Button>
              </div>
            </Reveal>
          </div>

          <div className="lg:col-span-5 lg:col-start-8">
            <Reveal delay={100}>
              <ol className="divide-y divide-ink-50/10 border-y border-ink-50/10">
                {STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="flex items-start gap-5 py-5 sm:gap-6"
                  >
                    <span className="mt-0.5 font-mono text-[0.6875rem] tracking-[0.18em] text-ink-500 tabular-nums">
                      {item.step}
                    </span>
                    <div>
                      <p className="text-[0.9375rem] font-medium text-bone">
                        {item.label}
                      </p>
                      <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-400">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
