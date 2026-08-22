import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Section, SectionHeading } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';
import { Button } from '@/components/ui/button';

const PILLARS = [
  {
    index: '01',
    title: 'Plane spotting',
    body: 'Movements, rare visitors, diversions and the daily rhythm of an airfield. Members share what is inbound, what is worth the drive, and where the light will be right.',
  },
  {
    index: '02',
    title: 'Aviation photography',
    body: 'Technique over gear. Panning, long lenses, low light, heat haze, editing — the craft of turning a movement into a photograph worth keeping.',
  },
  {
    index: '03',
    title: 'Shared experience',
    body: 'Airshow trips, ramp days, spotting locations and the stories that go with them. Aviation is better with people who understand why you set an alarm for 05:00.',
  },
];

/**
 * The light editorial band. Flipping the palette here is what gives the page
 * its rhythm - and makes the black sections feel deliberate rather than default.
 */
export function AboutSection() {
  return (
    <Section tone="light" id="about">
      <div className="container-page">
        <SectionHeading
          tone="light"
          eyebrow="About V1 Spotting"
          title={
            <>
              A community built around
              <br className="hidden sm:block" /> aircraft and the people who
              chase them.
            </>
          }
          lede="V1 Spotting exists for anyone who looks up. Whether you are logging registrations at the fence, flying a long lens at an airshow, or just starting out with a phone and a lot of enthusiasm — this is a place to share what you see and get better at capturing it."
        />

        <div className="mt-16 grid gap-px overflow-hidden rounded-xs border border-ink-950/12 bg-ink-950/12 sm:mt-20 md:grid-cols-3">
          {PILLARS.map((pillar, index) => (
            <Reveal
              key={pillar.title}
              delay={index * 90}
              className="group bg-bone p-7 transition-colors duration-300 hover:bg-bone-dim sm:p-9"
            >
              <span className="font-mono text-[0.625rem] tracking-[0.22em] text-ink-500">
                {pillar.index}
              </span>

              <h3 className="mt-6 text-xl font-semibold tracking-tight text-ink-950">
                {pillar.title}
              </h3>

              <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-600">
                {pillar.body}
              </p>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120} className="mt-12">
          <Button asChild variant="outline-inverse" size="lg">
            <Link href="/about">
              More about V1 Spotting
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </Reveal>
      </div>
    </Section>
  );
}
