import 'server-only';
import { readHashSalt } from '@/lib/env';

/**
 * One-way hashing of request metadata.
 *
 * Raw IP addresses and user agents are never stored. They are HMAC'd with a
 * server-side salt so that abuse can still be correlated (same hash = same
 * origin) without the database holding personal data that could be exfiltrated.
 *
 * Implemented on Web Crypto so the same code runs in the Node runtime and in
 * middleware on the Edge runtime.
 */

let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  keyPromise ??= crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(readHashSalt()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return keyPromise;
}

export async function hmacHex(value: string): Promise<string> {
  const signature = await crypto.subtle.sign(
    'HMAC',
    await getKey(),
    new TextEncoder().encode(value)
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Shorter digest - enough to correlate, cheap to index. */
export async function hmacShort(value: string, length = 32): Promise<string> {
  return (await hmacHex(value)).slice(0, length);
}

/**
 * Client IP for rate limiting and abuse correlation.
 *
 * SECURITY: `x-forwarded-for` is a request header. Any non-browser client can
 * set it to whatever it likes, so reading it naively lets an attacker mint a
 * fresh rate-limit bucket per request and walk straight through every limit —
 * including the brute-force protection on admin sign-in and the
 * anti-enumeration limit on status lookups.
 *
 * Precedence therefore runs:
 *
 *   1. Headers a platform *sets* and overwrites, which a client cannot forge
 *      end-to-end (Vercel, Cloudflare, Akamai, common ingress controllers).
 *   2. `x-forwarded-for` read from the RIGHT, not the left. A trusted proxy
 *      appends the address it saw, so the rightmost entries are the ones it
 *      wrote; anything a client prepended sits harmlessly to the left.
 *      TRUSTED_PROXY_HOPS says how many proxies sit in front of the app
 *      (default 1) and therefore how far from the right the real client is.
 *
 * Set TRUSTED_PROXY_HOPS=0 when the app is exposed directly with no proxy: the
 * forwarding headers are then wholly attacker-controlled and are ignored.
 */
function trustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (raw === undefined || raw === '') return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 1;
  return Math.min(parsed, 8);
}

export function getClientIp(headers: Headers): string {
  const hops = trustedProxyHops();

  /*
   * No trusted intermediary means NOTHING in the request can be believed —
   * including x-real-ip and the vendor headers below, which are only
   * trustworthy because a proxy overwrites them. Checked first, before any
   * header is read, so a rotating x-real-ip cannot mint fresh buckets.
   * All such traffic shares one bucket: that over-limits rather than
   * under-limits, which is the safe direction to fail.
   */
  if (hops === 0) return 'untrusted-forwarding';

  // (1) Headers a platform sets and overwrites at the edge.
  const platform =
    headers.get('x-vercel-forwarded-for') ??
    headers.get('cf-connecting-ip') ??
    headers.get('true-client-ip') ??
    headers.get('fly-client-ip') ??
    headers.get('x-real-ip');

  const trimmedPlatform = platform?.trim();
  if (trimmedPlatform) return trimmedPlatform;

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const chain = forwarded
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);

    // Walk in from the right by the number of proxies we trust.
    const candidate = chain[chain.length - hops];
    if (candidate) return candidate;
    // Chain shorter than the configured hop count: take the leftmost we have
    // rather than nothing, since a short chain cannot have been padded.
    if (chain[0]) return chain[0];
  }

  return 'unknown';
}

/** Stable, non-reversible identity for a request origin. */
export async function fingerprintRequest(headers: Headers) {
  const ip = getClientIp(headers);
  const userAgent = headers.get('user-agent') ?? 'unknown';

  const [ipHash, uaHash] = await Promise.all([
    hmacShort(`ip:${ip}`, 48),
    hmacShort(`ua:${userAgent}`, 32),
  ]);

  return { ipHash, uaHash };
}

/**
 * Constant-time comparison for shared secrets (the cron token).
 * Avoids leaking secret length or prefix through timing.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);

  let mismatch = left.length ^ right.length;
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i += 1) {
    mismatch |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return mismatch === 0;
}
