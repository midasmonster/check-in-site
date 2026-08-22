import { Binoculars, Camera, Compass, Users } from 'lucide-react';
import { Section, SectionHeading } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';

const FEATURES = [
  {
    icon: Users,
    title: 'Aviation Community',
    body: 'Spotters and photographers who actually talk to each other. Ask where to stand, what is inbound, or why your shots are soft — and get a real answer.',
  },
  {
    icon: Camera,
    title: 'Photography',
    body: 'Feedback that is honest and useful. Settings, technique, editing and critique from people shooting the same conditions you are.',
  },
  {
    icon: Binoculars,
    title: 'Spotting',
    body: 'Movements, schedules, rare registrations and the best vantage points — including the legal, safe ones, which are the only ones we share.',
  },
  {
    icon: Compass,
    title: 'Opportunities',
    body: 'Group trips, airshow meet-ups, ramp access when it is offered, and having your work featured to an audience that cares about aviation.',
  },
];

export function FeaturesSection() {
  return (
    <Section id="community" grid>
      <div className="container-page">
        <SectionHeading
          eyebrow="What you get"
          title="Four reasons people join."
          lede="No feeds full of reposts, no gatekeeping, no noise. A community with a clear purpose."
        />

        <ul className="mt-16 grid gap-4 sm:mt-20 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <Reveal
              as="li"
              key={feature.title}
              delay={index * 80}
              className="group relative flex flex-col rounded-xs border border-ink-50/10 bg-ink-925 p-7 transition-[border-color,background-color,transform] duration-300 ease-[var(--ease-out-quint)] hover:-translate-y-1 hover:border-ink-50/25 hover:bg-ink-900"
            >
              <span className="flex size-11 items-center justify-center border border-ink-50/12 text-ink-300 transition-colors duration-300 group-hover:border-ink-50/30 group-hover:text-bone">
                <feature.icon className="size-5" aria-hidden="true" />
              </span>

              <h3 className="mt-7 text-lg font-semibold tracking-tight text-bone">
                {feature.title}
              </h3>

              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-400">
                {feature.body}
              </p>

              {/* Hairline that draws in on hover - the only decorative motion. */}
              <span
                aria-hidden="true"
                className="absolute inset-x-7 bottom-0 h-px origin-left scale-x-0 bg-bone/40 transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-x-100"
              />
            </Reveal>
          ))}
        </ul>
      </div>
    </Section>
  );
}
