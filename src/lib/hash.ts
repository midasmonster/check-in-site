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
 * Best-effort client IP from proxy headers.
 *
 * Only the LEFT-most entry of `x-forwarded-for` is used, and only because this
 * application is expected to sit behind a trusted proxy (Vercel) that rewrites
 * the header. The value is never trusted for authorization - only for rate
 * limiting and abuse correlation, both of which degrade safely.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return (
    headers.get('cf-connecting-ip')?.trim() ||
    headers.get('x-real-ip')?.trim() ||
    headers.get('x-vercel-forwarded-for')?.trim() ||
    'unknown'
  );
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
