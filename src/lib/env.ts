import 'server-only';

/**
 * Server-side environment access.
 *
 * `import 'server-only'` above makes it a build error for any client component
 * to reach this module, so a secret can never be pulled into a browser bundle
 * by accident.
 *
 * Validation is LAZY on purpose. A fresh deployment with nothing configured yet
 * must still build and serve the public site; the pieces that genuinely need a
 * credential degrade gracefully and the admin dashboard reports exactly what is
 * missing. Nothing throws until a caller actually needs the value.
 */

type MissingReason = { configured: false; missing: string[] };
type Ready<T> = { configured: true } & T;

function first(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

/* -------------------------------------------------------------------------- */
/* Site                                                                        */
/* -------------------------------------------------------------------------- */

export function getSiteUrl(): string {
  const explicit = first('NEXT_PUBLIC_SITE_URL');
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercel = first('VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_URL');
  if (vercel) return `https://${vercel.replace(/\/+$/, '')}`;

  return 'http://localhost:3000';
}

/* -------------------------------------------------------------------------- */
/* Supabase                                                                    */
/* -------------------------------------------------------------------------- */

export type SupabasePublicConfig = Ready<{ url: string; anonKey: string }>;
export type SupabaseAdminConfig = Ready<{ url: string; serviceRoleKey: string }>;

/** Anon/publishable credentials. Safe to expose to the browser by design. */
export function readSupabasePublicConfig(): SupabasePublicConfig | MissingReason {
  const url = first('NEXT_PUBLIC_SUPABASE_URL');
  // Supabase's newer key naming is supported alongside the legacy names.
  const anonKey = first(
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
  );

  const missing: string[] = [];
  if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!anonKey) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !anonKey) return { configured: false, missing };

  return { configured: true, url: url.replace(/\/+$/, ''), anonKey };
}

/** Service-role credentials. Never leaves the server. */
export function readSupabaseAdminConfig(): SupabaseAdminConfig | MissingReason {
  const url = first('NEXT_PUBLIC_SUPABASE_URL');
  const serviceRoleKey = first('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');

  const missing: string[] = [];
  if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) return { configured: false, missing };

  return { configured: true, url: url.replace(/\/+$/, ''), serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabasePublicConfig().configured;
}

export function requireSupabaseAdminConfig(): SupabaseAdminConfig {
  const config = readSupabaseAdminConfig();
  if (!config.configured) {
    throw new ConfigurationError(
      `Supabase is not configured. Missing: ${config.missing.join(', ')}`
    );
  }
  return config;
}

/* -------------------------------------------------------------------------- */
/* Instagram / Meta Graph API                                                  */
/* -------------------------------------------------------------------------- */

export type InstagramConfig = Ready<{
  accessToken: string;
  userId: string;
  graphVersion: string;
  appId?: string;
  appSecret?: string;
}>;

/**
 * Credentials for the official Instagram Graph API.
 *
 * These come from a Meta app connected to the @v1_spotting professional
 * account — see README → "Instagram integration". There is deliberately no
 * code path that accepts a token from a request, a form or the database.
 */
export function readInstagramConfig(): InstagramConfig | MissingReason {
  const accessToken = first('INSTAGRAM_ACCESS_TOKEN');
  const userId = first('INSTAGRAM_USER_ID', 'INSTAGRAM_BUSINESS_ACCOUNT_ID');
  const graphVersion = first('INSTAGRAM_GRAPH_VERSION') ?? 'v23.0';

  const missing: string[] = [];
  if (!accessToken) missing.push('INSTAGRAM_ACCESS_TOKEN');
  if (!userId) missing.push('INSTAGRAM_USER_ID');
  if (!accessToken || !userId) return { configured: false, missing };

  return {
    configured: true,
    accessToken,
    userId,
    graphVersion,
    appId: first('INSTAGRAM_APP_ID', 'META_APP_ID'),
    appSecret: first('INSTAGRAM_APP_SECRET', 'META_APP_SECRET'),
  };
}

export function isInstagramConfigured(): boolean {
  return readInstagramConfig().configured;
}

/* -------------------------------------------------------------------------- */
/* Transactional email                                                         */
/* -------------------------------------------------------------------------- */

export type EmailConfig = Ready<{
  apiKey: string;
  from: string;
  replyTo?: string;
  baseUrl: string;
}>;

const DEFAULT_EMAIL_API = 'https://api.resend.com';

/**
 * Where the mailer posts.
 *
 * Overridable so the send path can be exercised against a local stub in tests
 * and so a self-hosted Resend-compatible gateway is possible. Anything that is
 * not HTTPS is refused unless it is loopback, which stops a mis-set variable
 * from quietly sending mail — API key attached — over plaintext to a host on
 * the internet.
 */
function readEmailBaseUrl(): string {
  const raw = first('EMAIL_API_BASE_URL');
  if (!raw) return DEFAULT_EMAIL_API;

  try {
    const url = new URL(raw);
    const loopback =
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === '[::1]';

    if (url.protocol !== 'https:' && !loopback) return DEFAULT_EMAIL_API;
    return url.origin;
  } catch {
    return DEFAULT_EMAIL_API;
  }
}

/**
 * Credentials for the transactional mailer (Resend).
 *
 * The API key and the From address are environment-only on purpose. Neither is
 * a setting an administrator can edit, so no one with console access can
 * repoint the platform's mail at a domain they control or read the key back
 * out of a form.
 */
export function readEmailConfig(): EmailConfig | MissingReason {
  const apiKey = first('RESEND_API_KEY', 'EMAIL_API_KEY');
  const from = first('EMAIL_FROM');

  const missing: string[] = [];
  if (!apiKey) missing.push('RESEND_API_KEY');
  if (!from) missing.push('EMAIL_FROM');
  if (!apiKey || !from) return { configured: false, missing };

  return {
    configured: true,
    apiKey,
    from,
    replyTo: first('EMAIL_REPLY_TO'),
    baseUrl: readEmailBaseUrl(),
  };
}

export function isEmailConfigured(): boolean {
  return readEmailConfig().configured;
}

/* -------------------------------------------------------------------------- */
/* Secrets used for integrity, not for identity                                */
/* -------------------------------------------------------------------------- */

/**
 * Shared secret for the scheduled sync endpoint. Vercel Cron sends it as
 * `Authorization: Bearer <CRON_SECRET>`.
 */
export function readCronSecret(): string | undefined {
  return first('CRON_SECRET');
}

/**
 * Salt for one-way hashing of request metadata (IP, user agent, rate-limit
 * keys). Falls back to the service-role key so the application still functions
 * before it is set, but a dedicated value is strongly recommended and the
 * admin dashboard flags its absence.
 */
export function readHashSalt(): string {
  const explicit = first('APP_HASH_SALT', 'HASH_SALT');
  if (explicit) return explicit;

  const fallback = first('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');
  if (fallback) return `derived:${fallback}`;

  // Local development without any configuration. Hashes are still one-way,
  // they are simply not resistant to an attacker who reads this source file.
  return 'v1-spotting-development-salt';
}

export function hasDedicatedHashSalt(): boolean {
  return Boolean(first('APP_HASH_SALT', 'HASH_SALT'));
}

/* -------------------------------------------------------------------------- */

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/**
 * Snapshot of configuration health for the admin dashboard.
 * Reports only booleans and variable NAMES — never a value, never a prefix.
 */
export function readConfigurationHealth() {
  const supabasePublic = readSupabasePublicConfig();
  const supabaseAdmin = readSupabaseAdminConfig();
  const instagram = readInstagramConfig();
  const email = readEmailConfig();

  return {
    email: {
      ok: email.configured,
      missing: email.configured ? [] : email.missing,
      // The address only — never the key, and never a prefix of it.
      from: email.configured ? email.from : null,
    },
    supabase: {
      ok: supabasePublic.configured && supabaseAdmin.configured,
      missing: [
        ...(supabasePublic.configured ? [] : supabasePublic.missing),
        ...(supabaseAdmin.configured ? [] : supabaseAdmin.missing),
      ].filter((value, index, all) => all.indexOf(value) === index),
    },
    instagram: {
      ok: instagram.configured,
      missing: instagram.configured ? [] : instagram.missing,
      canRefreshToken: instagram.configured
        ? Boolean(instagram.appId && instagram.appSecret)
        : false,
      graphVersion: instagram.configured ? instagram.graphVersion : null,
    },
    cron: {
      ok: Boolean(readCronSecret()),
      missing: readCronSecret() ? [] : ['CRON_SECRET'],
    },
    hashing: {
      ok: hasDedicatedHashSalt(),
      missing: hasDedicatedHashSalt() ? [] : ['APP_HASH_SALT'],
    },
  };
}

export type ConfigurationHealth = ReturnType<typeof readConfigurationHealth>;
