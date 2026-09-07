import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Binoculars, Camera, Compass, Users } from 'lucide-react';
import { PageHero } from '@/components/site/page-hero';
import { Section, SectionHeading } from '@/components/ui/section';
import { Reveal } from '@/components/ui/reveal';
import { Button } from '@/components/ui/button';
import { InstagramCta } from '@/components/site/instagram-cta';
import { StructuredData } from '@/components/site/structured-data';
import { breadcrumbSchema, faqSchema } from '@/lib/structured-data';
import { InstagramIcon } from '@/components/brand/instagram-icon';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About',
  description:
    'V1 Spotting is an aviation spotting and photography community for plane spotters, aviation photographers and enthusiasts. Learn what the community is, what we do, and how membership works.',
  alternates: { canonical: '/about' },
  openGraph: {
    url: `${siteConfig.url}/about`,
    title: `About — ${siteConfig.name}`,
    description:
      'What V1 Spotting is, what the community does, and how to become part of it.',
  },
};

const DISCIPLINES = [
  {
    icon: Binoculars,
    title: 'Spotting',
    body: 'Movements, registrations, rare visitors and diversions. Members share what is inbound and where to be — always from legal, publicly accessible vantage points.',
  },
  {
    icon: Camera,
    title: 'Photography',
    body: 'The craft of the frame: panning at 1/60, long lenses through heat haze, golden-hour arrivals, night ramps, and the editing that finishes the job.',
  },
  {
    icon: Users,
    title: 'Community',
    body: 'Honest critique, genuine help and no gatekeeping. Newer spotters get pointed in the right direction rather than talked down to.',
  },
  {
    icon: Compass,
    title: 'Experiences',
    body: 'Airshow meet-ups, group spotting days and the occasional ramp opportunity — plus the chance to have your work seen by an audience that cares.',
  },
];

const FAQS = [
  {
    question: 'Do I need professional camera equipment to join V1 Spotting?',
    answer:
      'No. A phone and genuine interest are enough. Members range from people photographing their first arrival to photographers working with long telephoto setups. What matters is enthusiasm and a willingness to learn.',
  },
  {
    question: 'How long does an application take to review?',
    answer:
      'Every application is read by a person, so it is not instant. You receive a reference number immediately and can check your status at any time on the application status page.',
  },
  {
    question: 'What are the rules of the community?',
    answer:
      'Safety and legality first, only ever share your own work, respect airport operations and privacy, keep information accurate, and treat other members properly. The full rules are on the terms page and must be accepted as part of applying.',
  },
  {
    question: 'Where can I see V1 Spotting content?',
    answer:
      'The latest aviation photography is published on the official Instagram account @v1_spotting, and mirrored automatically onto this website.',
  },
];

export default function AboutPage() {
  return (
    <>
      <StructuredData
        data={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'About', path: '/about' },
        ])}
      />
      <StructuredData data={faqSchema(FAQS)} />

      <PageHero
        eyebrow="About the community"
        title="Aviation, taken seriously — without taking itself too seriously."
        lede="V1 Spotting is a community of plane spotters, aviation photographers and enthusiasts. It exists because aviation is better shared: the rare visitor is more fun when someone else is at the fence with you, and a photograph is better when someone honest tells you how to improve it."
        breadcrumb={[
          { label: 'Home', href: '/' },
          { label: 'About', href: '/about' },
        ]}
      >
        <div className="flex flex-col gap-3 sm:flex-row">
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
              {siteConfig.instagram.display}
            </a>
          </Button>
        </div>
      </PageHero>

      {/* The story --------------------------------------------------- */}
      <Section tone="light">
        <div className="container-page grid gap-14 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <Reveal>
              <p className="eyebrow text-ink-500">What V1 Spotting is</p>
              <h2 className="mt-6 text-display-xs font-semibold text-ink-950 sm:text-display-sm">
                A name borrowed from the flight deck.
              </h2>
            </Reveal>
          </div>

          <div className="space-y-6 text-[1.0625rem] leading-relaxed text-ink-600 lg:col-span-6 lg:col-start-7">
            <Reveal delay={80}>
              <p>
                <strong className="font-semibold text-ink-950">V1</strong> is the
                takeoff decision speed — the point where the aircraft is
                committed and the crew is going flying. It is a good name for a
                community about the moment of commitment: getting up early,
                driving out to the fence, waiting for the light, and pressing
                the shutter at exactly the right instant.
              </p>
            </Reveal>

            <Reveal delay={140}>
              <p>
                What started as a place to post good aviation photography has
                grown into a proper community: spotters trading movement
                information, photographers swapping technique, and members
                organising trips to airshows and airfields together.
              </p>
            </Reveal>

            <Reveal delay={200}>
              <p>
                We are deliberately not a repost account. Everything shared
                through V1 Spotting is the work of the person who made it, and
                credit is not negotiable. That single rule is most of what keeps
                the community worth being part of.
              </p>
            </Reveal>

            <Reveal delay={260}>
              <p>
                Membership is by application because the community is built on
                trust — around safety, around operations, and around each
                other&rsquo;s work.
              </p>
            </Reveal>
          </div>
        </div>
      </Section>

      {/* Disciplines -------------------------------------------------- */}
      <Section grid>
        <div className="container-page">
          <SectionHeading
            eyebrow="What we do"
            title="Four things, done properly."
          />

          <div className="mt-16 grid gap-4 sm:mt-20 sm:grid-cols-2">
            {DISCIPLINES.map((item, index) => (
              <Reveal
                key={item.title}
                delay={index * 80}
                className="group flex gap-6 rounded-xs border border-ink-50/10 bg-ink-925 p-7 transition-[border-color,background-color] duration-300 hover:border-ink-50/25 hover:bg-ink-900 sm:p-9"
              >
                <span className="flex size-11 shrink-0 items-center justify-center border border-ink-50/12 text-ink-300 transition-colors duration-300 group-hover:border-ink-50/30 group-hover:text-bone">
                  <item.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-bone">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-400">
                    {item.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* FAQ ---------------------------------------------------------- */}
      <Section tone="light">
        <div className="container-page">
          <SectionHeading
            tone="light"
            eyebrow="Common questions"
            title="Before you apply."
          />

          <dl className="mt-14 divide-y divide-ink-950/12 border-y border-ink-950/12">
            {FAQS.map((faq, index) => (
              <Reveal key={faq.question} delay={index * 60} className="py-7">
                <dt className="text-lg font-semibold tracking-tight text-ink-950">
                  {faq.question}
                </dt>
                <dd className="mt-3 max-w-3xl text-[0.9375rem] leading-relaxed text-ink-600">
                  {faq.answer}
                </dd>
              </Reveal>
            ))}
          </dl>

          <Reveal delay={120} className="mt-12">
            <Button asChild size="lg" variant="inverse">
              <Link href="/apply">
                Apply to Join V1 Spotting
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </Reveal>
        </div>
      </Section>

      <InstagramCta />
    </>
  );
}
