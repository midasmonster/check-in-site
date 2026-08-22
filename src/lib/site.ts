/**
 * Static, public brand + site configuration.
 *
 * Nothing secret may ever live in this file — it is imported by client
 * components and is therefore fully visible in the browser bundle.
 */

export const INSTAGRAM_HANDLE = 'v1_spotting';
export const INSTAGRAM_URL = 'https://www.instagram.com/v1_spotting/';

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  // Vercel provides this automatically for preview/production deployments.
  const vercel = process.env.NEXT_PUBLIC_VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, '')}`;

  return 'http://localhost:3000';
}

export const siteConfig = {
  name: 'V1 Spotting',
  shortName: 'V1',
  url: resolveSiteUrl(),
  locale: 'en_ZA',
  tagline: 'Where Aviation Meets Community.',
  description:
    'V1 Spotting is an aviation spotting and photography community — plane spotters, aviation photographers and enthusiasts sharing the aircraft they chase, the airports they work and the images they make.',
  shortDescription:
    'An aviation spotting and photography community. Spotters, photographers and enthusiasts.',
  instagram: {
    handle: INSTAGRAM_HANDLE,
    display: `@${INSTAGRAM_HANDLE}`,
    url: INSTAGRAM_URL,
  },
  keywords: [
    'V1 Spotting',
    'V1 Spotting South Africa',
    'aviation spotting',
    'plane spotting',
    'planespotting',
    'aviation photography',
    'South African aviation photography',
    'South Africa plane spotting',
    'aircraft photography',
    'avgeek community',
    'spotting community',
    'airport spotting',
  ],
} as const;

/** Primary public navigation. Admin is deliberately not part of this list. */
export const primaryNav = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/latest', label: 'Latest' },
  { href: '/apply', label: 'Apply' },
] as const;

export const footerNav = {
  explore: [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About' },
    { href: '/latest', label: 'Latest' },
    { href: '/apply', label: 'Apply' },
  ],
  legal: [
    { href: '/privacy', label: 'Privacy Policy' },
    { href: '/terms', label: 'Terms & Community Rules' },
    { href: '/application-status', label: 'Check Application Status' },
  ],
} as const;

/**
 * The community rules an applicant must accept. Rendered on /terms and in the
 * final step of the application. Kept in one place so they can never drift.
 */
export const communityRules = [
  {
    title: 'Safety and legality come first',
    body: 'Never trespass, never enter restricted or airside areas without authorisation, and always follow the instructions of airport security, ground staff and law enforcement. No image is worth a security incident.',
  },
  {
    title: 'Your own work only',
    body: 'Only share photographs and video you personally captured. Never repost, crop out watermarks from, or claim credit for another photographer’s work. Credit is non-negotiable.',
  },
  {
    title: 'Respect operations and privacy',
    body: 'Do not interfere with aircraft movements, ground operations or emergency services. Do not publish personal information about crew, passengers or staff.',
  },
  {
    title: 'Accurate information',
    body: 'Aircraft type, registration, operator, airport and date should be correct to the best of your knowledge. Corrections are welcomed, not resented.',
  },
  {
    title: 'Treat the community properly',
    body: 'No harassment, discrimination, gatekeeping or abuse. Newer spotters get help, not ridicule. Disagreements stay civil.',
  },
  {
    title: 'No spam or self-promotion without context',
    body: 'The community is for aviation content. Commercial promotion, unrelated links and repetitive posting are not permitted.',
  },
  {
    title: 'Represent V1 Spotting well',
    body: 'When you spot wearing or carrying V1 Spotting identity, you represent the community. Conduct in public reflects on everyone.',
  },
] as const;

export type CommunityRule = (typeof communityRules)[number];
