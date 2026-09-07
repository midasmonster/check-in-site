import { z } from 'zod';
import {
  cleanLine,
  cleanParagraph,
  normalizeEmail,
  normalizeInstagramHandle,
  normalizeReference,
} from '@/lib/sanitize';

/**
 * The single source of truth for input shape.
 *
 * These schemas run in the browser (for instant feedback) AND on the server
 * (as the only thing that is actually trusted). Because both sides run the same
 * sanitisers and the same bounds, a value that passes in the browser is
 * guaranteed to satisfy the database CHECK constraints too - and a value that
 * skips the browser entirely still cannot get past the server.
 */

/* -------------------------------------------------------------------------- */
/* Primitives                                                                  */
/* -------------------------------------------------------------------------- */

function line(config: {
  min: number;
  max: number;
  required: string;
  tooShort?: string;
  tooLong?: string;
}) {
  return z
    .string({ error: config.required })
    // Clean to max + 1, not to max. Truncating to the limit here would make
    // the .max() below unreachable: an over-long value would be silently
    // trimmed and accepted rather than reported. One character of headroom
    // keeps the bound cheap while letting Zod give the real answer.
    .transform((value) => cleanLine(value, config.max + 1))
    .pipe(
      z
        .string()
        .min(config.min, config.tooShort ?? config.required)
        .max(config.max, config.tooLong ?? `Please keep this under ${config.max} characters.`)
    );
}

function paragraph(config: {
  min: number;
  max: number;
  required: string;
  tooShort: string;
}) {
  return z
    .string({ error: config.required })
    // See `line` above: max + 1 so the .max() below can actually fire.
    .transform((value) => cleanParagraph(value, config.max + 1))
    .pipe(
      z
        .string()
        .min(config.min, config.tooShort)
        .max(config.max, `Please keep this under ${config.max} characters.`)
    );
}

const emailField = z
  .string({ error: 'Your email address is required.' })
  // Length is checked, never trimmed: truncating an over-long address would
  // produce a DIFFERENT address that could still parse as valid, and we would
  // store and mail the wrong one.
  .transform((value) => normalizeEmail(value, 255))
  .pipe(
    z
      .email({ error: 'Enter a valid email address.' })
      .min(5, 'Enter a valid email address.')
      .max(254, 'That email address is too long.')
  );

const instagramField = z
  .string({ error: 'Your Instagram username is required.' })
  // Likewise: a handle trimmed to 30 characters is a different handle, and
  // one that probably does not exist. Report it instead.
  .transform((value) => normalizeInstagramHandle(value, 31))
  .pipe(
    z
      .string()
      .min(1, 'Your Instagram username is required.')
      .max(30, 'Instagram usernames are at most 30 characters.')
      .regex(
        /^[A-Za-z0-9._]+$/,
        'Use only letters, numbers, full stops and underscores.'
      )
  );

export const referenceField = z
  .string({ error: 'Your application reference is required.' })
  .transform(normalizeReference)
  .pipe(
    z
      .string()
      .regex(
        /^V1-[A-Z0-9]{8}$/,
        'References look like V1-XXXXXXXX. Check the one in your confirmation.'
      )
  );

/* -------------------------------------------------------------------------- */
/* Application - option lists shared with the UI                               */
/* -------------------------------------------------------------------------- */

export const SPOTTING_EXPERIENCE_OPTIONS = [
  'Less than a year',
  '1 to 2 years',
  '3 to 5 years',
  '6 to 10 years',
  'More than 10 years',
] as const;

export const PHOTOGRAPHY_EXPERIENCE_OPTIONS = [
  'Just starting out',
  'Hobbyist',
  'Enthusiast',
  'Semi-professional',
  'Professional',
] as const;

/* -------------------------------------------------------------------------- */
/* Application - per-step schemas                                              */
/* -------------------------------------------------------------------------- */

export const applicationStepOneSchema = z.object({
  fullName: line({
    min: 2,
    max: 120,
    required: 'Your full name is required.',
    tooShort: 'Please enter your full name.',
  }),
  email: emailField,
  instagramUsername: instagramField,
  location: line({
    min: 2,
    max: 120,
    required: 'Your location is required.',
    tooShort: 'Please enter a city or region.',
  }),
});

export const applicationStepTwoSchema = z.object({
  spottingExperience: z.enum(SPOTTING_EXPERIENCE_OPTIONS, {
    error: 'Choose how long you have been spotting.',
  }),
  favouriteAirport: line({
    min: 2,
    max: 120,
    required: 'Your favourite airport is required.',
    tooShort: 'Please name an airport.',
  }),
  favouriteAircraft: line({
    min: 2,
    max: 120,
    required: 'Your favourite aircraft is required.',
    tooShort: 'Please name an aircraft.',
  }),
  equipment: line({
    min: 2,
    max: 200,
    required: 'Tell us what you shoot with.',
    tooShort: 'Tell us what you shoot with - a phone is a perfectly good answer.',
  }),
  photographyExperience: z.enum(PHOTOGRAPHY_EXPERIENCE_OPTIONS, {
    error: 'Choose your photography experience level.',
  }),
});

export const applicationStepThreeSchema = z.object({
  aboutYou: paragraph({
    min: 40,
    max: 2000,
    required: 'Tell us about yourself.',
    tooShort: 'Please write at least a couple of sentences (40 characters).',
  }),
  whyJoin: paragraph({
    min: 40,
    max: 2000,
    required: 'Tell us why you want to join.',
    tooShort: 'Please write at least a couple of sentences (40 characters).',
  }),
  contribution: paragraph({
    min: 20,
    max: 2000,
    required: 'Tell us what you can bring to the community.',
    tooShort: 'Please write at least a sentence (20 characters).',
  }),
});

export const applicationStepFourSchema = z.object({
  agreeToRules: z.literal(true, {
    error: 'You must accept the community rules to apply.',
  }),
  rulesVersion: z.coerce.number().int().min(1).max(9999).default(1),
});

/** Fields the UI never shows. Cheap, accessible bot resistance. */
const antiAbuseSchema = z.object({
  /**
   * Honeypot. A real person leaves this empty because they never see it.
   *
   * Deliberately NOT validated as "must be empty" here: a field-level error
   * would tell an automated client exactly which input gave it away. The API
   * checks it separately and answers with the same generic refusal it uses for
   * every other bot signal.
   */
  website: z.string().max(200).optional().default(''),
  /** Epoch ms when the form was opened, used to reject instant submissions. */
  startedAt: z.coerce.number().int().nonnegative().optional(),
});

export const applicationSchema = applicationStepOneSchema
  .extend(applicationStepTwoSchema.shape)
  .extend(applicationStepThreeSchema.shape)
  .extend(applicationStepFourSchema.shape)
  .extend(antiAbuseSchema.shape);

export type ApplicationInput = z.input<typeof applicationSchema>;
export type ApplicationPayload = z.output<typeof applicationSchema>;

/** The per-step schemas in order, so the wizard can validate incrementally. */
export const applicationStepSchemas = [
  applicationStepOneSchema,
  applicationStepTwoSchema,
  applicationStepThreeSchema,
  applicationStepFourSchema,
] as const;

/* -------------------------------------------------------------------------- */
/* Public status lookup                                                        */
/* -------------------------------------------------------------------------- */

export const statusLookupSchema = z.object({
  reference: referenceField,
  email: emailField,
});

export type StatusLookupInput = z.input<typeof statusLookupSchema>;

/* -------------------------------------------------------------------------- */
/* Admin                                                                       */
/* -------------------------------------------------------------------------- */

export const adminLoginSchema = z.object({
  email: emailField,
  password: z
    .string({ error: 'Enter your password.' })
    .min(1, 'Enter your password.')
    // Upper bound only, to stop absurd payloads. Password *strength* policy is
    // owned by Supabase Auth, not re-implemented here.
    .max(200, 'That password is too long.'),
  next: z
    .string()
    .max(300)
    .optional()
    // Only same-site admin paths are accepted as a post-login destination, so
    // the parameter cannot be used as an open redirect.
    .transform((value) =>
      value && /^\/admin(?:\/[\w\-/[\]]*)?$/.test(value) ? value : '/admin'
    ),
});

export const applicationStatusSchema = z.enum([
  'pending',
  'under_review',
  'approved',
  'rejected',
]);

export const adminStatusUpdateSchema = z
  .object({
    status: applicationStatusSchema,
    reason: z
      .string()
      .transform((value) => cleanParagraph(value, 1000))
      .pipe(z.string().max(1000, 'Keep the reason under 1000 characters.'))
      .optional(),
    reasonVisibleToApplicant: z.boolean().optional().default(false),
  })
  .refine(
    (value) =>
      !value.reasonVisibleToApplicant ||
      (value.reason !== undefined && value.reason.length > 0),
    {
      message: 'Add a reason before making it visible to the applicant.',
      path: ['reason'],
    }
  );

export const adminNoteSchema = z.object({
  body: paragraph({
    min: 1,
    max: 4000,
    required: 'Write something before saving the note.',
    tooShort: 'Write something before saving the note.',
  }),
});

export const adminSettingSchema = z.object({
  key: z
    .string()
    .regex(/^[a-z][a-z0-9_]{2,63}$/, 'That setting name is not recognised.'),
  value: z.unknown(),
});

export const adminSettingsUpdateSchema = z.object({
  settings: z.array(adminSettingSchema).min(1).max(32),
});

export const instagramPostVisibilitySchema = z.object({
  postId: z.uuid('That post could not be found.'),
  hidden: z.boolean(),
});

/* -------------------------------------------------------------------------- */
/* Admin list query - parsed from the URL, never trusted                       */
/* -------------------------------------------------------------------------- */

export const ADMIN_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export const adminApplicationsQuerySchema = z.object({
  q: z
    .string()
    .transform((value) => cleanLine(value, 100))
    .pipe(z.string().max(100))
    .optional()
    .catch(undefined),
  status: applicationStatusSchema.optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  sort: z
    .enum(['created_at', 'updated_at', 'full_name', 'status'])
    .default('created_at')
    .catch('created_at'),
  dir: z.enum(['asc', 'desc']).default('desc').catch('desc'),
  page: z.coerce.number().int().min(1).max(10_000).default(1).catch(1),
  perPage: z.coerce
    .number()
    .int()
    .refine((value) => (ADMIN_PAGE_SIZE_OPTIONS as readonly number[]).includes(value))
    .default(25)
    .catch(25),
});

export type AdminApplicationsQuery = z.output<typeof adminApplicationsQuerySchema>;

/* -------------------------------------------------------------------------- */
/* Error shaping                                                               */
/* -------------------------------------------------------------------------- */

/** Turns a ZodError into the `{ field: [messages] }` shape the API returns. */
export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const output: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
    (output[key] ??= []).push(issue.message);
  }

  return output;
}
