import { siteConfig } from '@/lib/site';
import type { EmailKind } from '@/types/database';

/**
 * Email bodies.
 *
 * Deliberately plain: a dark, restrained, single-column layout with system
 * fonts, inline styles and no images. Mail clients strip stylesheets, block
 * remote images and render at unpredictable widths, so anything cleverer would
 * degrade into a mess in half the inboxes it reaches.
 *
 * Every message is sent as multipart — `text` is a real, readable alternative,
 * not a stub, because a plain-text part materially improves deliverability and
 * some recipients genuinely prefer it.
 *
 * No secret ever reaches this module. It builds strings from an application
 * row and the public site config, nothing else.
 */

const BRAND = {
  ink: '#0b0b0d',
  panel: '#141417',
  line: '#26262b',
  bone: '#f1f1f0',
  grey: '#a0a0a8',
  dim: '#71717a',
} as const;

/** Escapes text for HTML. Applied to every interpolated value without exception. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type EmailBody = { subject: string; html: string; text: string };

type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'reference'; value: string }
  | { type: 'callout'; label: string; text: string }
  | { type: 'button'; label: string; href: string }
  | { type: 'detail'; label: string; value: string };

function renderBlockHtml(block: Block): string {
  switch (block.type) {
    case 'paragraph':
      return `<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:${BRAND.grey}">${esc(block.text)}</p>`;

    case 'reference':
      return [
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px">`,
        `<tr><td style="padding:20px 24px;background:${BRAND.panel};border:1px solid ${BRAND.line}">`,
        `<p style="margin:0 0 8px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:${BRAND.dim}">Your application reference</p>`,
        `<p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:26px;letter-spacing:0.08em;color:${BRAND.bone}">${esc(block.value)}</p>`,
        `</td></tr></table>`,
      ].join('');

    case 'callout':
      return [
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px">`,
        `<tr><td style="padding:18px 22px;background:${BRAND.panel};border-left:2px solid ${BRAND.line}">`,
        `<p style="margin:0 0 6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:${BRAND.dim}">${esc(block.label)}</p>`,
        `<p style="margin:0;font-size:15px;line-height:1.7;color:${BRAND.bone}">${esc(block.text)}</p>`,
        `</td></tr></table>`,
      ].join('');

    case 'detail':
      return [
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 10px">`,
        `<tr>`,
        `<td width="150" style="padding:6px 0;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${BRAND.dim};vertical-align:top">${esc(block.label)}</td>`,
        `<td style="padding:6px 0;font-size:14px;line-height:1.6;color:${BRAND.bone};vertical-align:top">${esc(block.value)}</td>`,
        `</tr></table>`,
      ].join('');

    case 'button':
      return [
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px">`,
        `<tr><td style="background:${BRAND.bone}">`,
        `<a href="${esc(block.href)}" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:500;color:${BRAND.ink};text-decoration:none">${esc(block.label)}</a>`,
        `</td></tr></table>`,
      ].join('');
  }
}

function renderBlockText(block: Block): string {
  switch (block.type) {
    case 'paragraph':
      return block.text;
    case 'reference':
      return `Your application reference: ${block.value}`;
    case 'callout':
      return `${block.label.toUpperCase()}\n${block.text}`;
    case 'detail':
      return `${block.label}: ${block.value}`;
    case 'button':
      return `${block.label}: ${block.href}`;
  }
}

function layout(options: {
  preheader: string;
  heading: string;
  blocks: Block[];
  footerNote?: string;
}): { html: string; text: string } {
  const html = [
    `<!doctype html><html lang="en"><head>`,
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width,initial-scale=1">`,
    `<meta name="color-scheme" content="dark light">`,
    `<title>${esc(options.heading)}</title>`,
    `</head>`,
    `<body style="margin:0;padding:0;background:${BRAND.ink};color:${BRAND.bone};-webkit-font-smoothing:antialiased">`,
    // Preheader: the grey preview line an inbox shows next to the subject.
    // Hidden in the body itself.
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(options.preheader)}</div>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${BRAND.ink}">`,
    `<tr><td align="center" style="padding:40px 16px">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">`,

    // Masthead
    `<tr><td style="padding:0 0 32px;border-bottom:1px solid ${BRAND.line}">`,
    `<span style="font-size:15px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${BRAND.bone}">V1 Spotting</span>`,
    `</td></tr>`,

    `<tr><td style="padding:36px 0 0">`,
    `<h1 style="margin:0 0 24px;font-size:24px;line-height:1.3;font-weight:600;color:${BRAND.bone}">${esc(options.heading)}</h1>`,
    options.blocks.map(renderBlockHtml).join(''),
    `</td></tr>`,

    // Footer
    `<tr><td style="padding:32px 0 0;border-top:1px solid ${BRAND.line}">`,
    options.footerNote
      ? `<p style="margin:0 0 12px;font-size:12px;line-height:1.7;color:${BRAND.dim}">${esc(options.footerNote)}</p>`
      : '',
    `<p style="margin:0;font-size:12px;line-height:1.7;color:${BRAND.dim}">`,
    `${esc(siteConfig.name)} &middot; `,
    `<a href="${esc(siteConfig.instagram.url)}" style="color:${BRAND.grey};text-decoration:underline">${esc(siteConfig.instagram.display)}</a> &middot; `,
    `<a href="${esc(siteConfig.url)}" style="color:${BRAND.grey};text-decoration:underline">${esc(siteConfig.url.replace(/^https?:\/\//, ''))}</a>`,
    `</p>`,
    `</td></tr>`,

    `</table></td></tr></table></body></html>`,
  ].join('');

  const text = [
    'V1 SPOTTING',
    '',
    options.heading,
    '',
    ...options.blocks.map(renderBlockText),
    '',
    '—',
    options.footerNote ?? '',
    `${siteConfig.instagram.display} · ${siteConfig.url}`,
  ]
    .filter((line, index, all) => !(line === '' && all[index - 1] === ''))
    .join('\n')
    .trim();

  return { html, text };
}

/* -------------------------------------------------------------------------- */
/* The messages                                                                */
/* -------------------------------------------------------------------------- */

export type ApplicationSummary = {
  reference: string;
  fullName: string;
  instagramUsername: string;
  location: string;
};

export function applicationReceivedEmail(
  application: ApplicationSummary
): EmailBody {
  const firstName = application.fullName.split(/\s+/)[0] ?? 'there';

  const { html, text } = layout({
    preheader: `Your application reference is ${application.reference}. Keep it — you need it to check your status.`,
    heading: `We have your application, ${firstName}.`,
    blocks: [
      {
        type: 'paragraph',
        text: 'Thank you for applying to join V1 Spotting. Your application is in the queue and a person — not a script — will read it.',
      },
      { type: 'reference', value: application.reference },
      {
        type: 'paragraph',
        text: 'Save that reference. Together with this email address it is the only thing that unlocks your application status, so we cannot look it up for you without both.',
      },
      {
        type: 'button',
        label: 'Check application status',
        href: `${siteConfig.url}/application-status`,
      },
      {
        type: 'paragraph',
        text: 'Reviews are done by hand, so give us a little time. You will get an email the moment there is a decision.',
      },
    ],
    footerNote:
      'You are receiving this because an application was submitted with this email address. If that was not you, ignore this message and nothing further will happen.',
  });

  return {
    subject: `Application received — ${application.reference}`,
    html,
    text,
  };
}

export function applicationApprovedEmail(
  application: ApplicationSummary
): EmailBody {
  const firstName = application.fullName.split(/\s+/)[0] ?? 'there';

  const { html, text } = layout({
    preheader: 'Your application to join V1 Spotting has been approved.',
    heading: `Welcome to V1 Spotting, ${firstName}.`,
    blocks: [
      {
        type: 'paragraph',
        text: 'Your application has been approved. We liked what you wrote, and we are glad to have you.',
      },
      { type: 'detail', label: 'Reference', value: application.reference },
      {
        type: 'paragraph',
        text: `Follow ${siteConfig.instagram.display} if you have not already — that is where the community lives day to day, and where you will see the work everyone is putting out.`,
      },
      {
        type: 'button',
        label: `Open ${siteConfig.instagram.display}`,
        href: siteConfig.instagram.url,
      },
      {
        type: 'paragraph',
        text: 'The community rules you accepted when you applied still apply: safety and legality first, your own work only, and everyone gets treated properly.',
      },
    ],
  });

  return {
    subject: 'Your V1 Spotting application has been approved',
    html,
    text,
  };
}

export function applicationRejectedEmail(
  application: ApplicationSummary,
  publicReason: string | null
): EmailBody {
  const firstName = application.fullName.split(/\s+/)[0] ?? 'there';

  const blocks: Block[] = [
    {
      type: 'paragraph',
      text: 'Thank you for applying to V1 Spotting, and for the time you put into it. On this occasion your application was not accepted.',
    },
    { type: 'detail', label: 'Reference', value: application.reference },
  ];

  // A reason is included only when a reviewer explicitly marked it as
  // shareable. Internal notes never reach the applicant.
  if (publicReason) {
    blocks.push({ type: 'callout', label: 'Reviewer note', text: publicReason });
  }

  blocks.push(
    {
      type: 'paragraph',
      text: 'This is not a permanent door. If your spotting or your photography moves on, you are welcome to apply again.',
    },
    {
      type: 'paragraph',
      text: `In the meantime, ${siteConfig.instagram.display} is open to everybody — follow along and keep shooting.`,
    },
    {
      type: 'button',
      label: `Open ${siteConfig.instagram.display}`,
      href: siteConfig.instagram.url,
    }
  );

  const { html, text } = layout({
    preheader: 'A decision has been made on your V1 Spotting application.',
    heading: `A decision on your application, ${firstName}.`,
    blocks,
  });

  return {
    subject: 'An update on your V1 Spotting application',
    html,
    text,
  };
}

export function adminNewApplicationEmail(
  application: ApplicationSummary,
  applicationId: string
): EmailBody {
  const { html, text } = layout({
    preheader: `${application.fullName} (@${application.instagramUsername}) applied from ${application.location}.`,
    heading: 'A new application is waiting.',
    blocks: [
      { type: 'detail', label: 'Name', value: application.fullName },
      { type: 'detail', label: 'Reference', value: application.reference },
      { type: 'detail', label: 'Instagram', value: `@${application.instagramUsername}` },
      { type: 'detail', label: 'Location', value: application.location },
      {
        type: 'button',
        label: 'Open in the console',
        href: `${siteConfig.url}/admin/applications/${applicationId}`,
      },
      {
        type: 'paragraph',
        text: 'The full application, its history and your internal notes are in the console. This email deliberately carries only enough to tell you it arrived.',
      },
    ],
    footerNote:
      'You are receiving this because you are an active administrator. Deactivate the account to stop these.',
  });

  return {
    subject: `New application — ${application.fullName} (${application.reference})`,
    html,
    text,
  };
}

/** Human labels for the admin console's delivery log. */
export const EMAIL_KIND_LABELS: Record<EmailKind, string> = {
  application_received: 'Application received',
  application_approved: 'Application approved',
  application_rejected: 'Application rejected',
  admin_new_application: 'New application alert',
};
