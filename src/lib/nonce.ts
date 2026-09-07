import 'server-only';
import { headers } from 'next/headers';

/**
 * Per-request CSP nonce generated in `src/middleware.ts`.
 *
 * Any inline <script> the application renders itself (currently only JSON-LD)
 * must carry this value, otherwise the Content-Security-Policy will block it.
 */
export async function getNonce(): Promise<string | undefined> {
  const store = await headers();
  return store.get('x-nonce') ?? undefined;
}

/**
 * Opts the whole HTML tree into per-request rendering.
 *
 * This is LOAD-BEARING, not a performance knob. A statically prerendered page
 * has its script tags baked at build time, with no nonce in them — but the
 * proxy still sends a nonce-based `Content-Security-Policy` at request time,
 * and `'strict-dynamic'` makes the browser ignore the `'self'` fallback. The
 * result is that every script on that page is refused and the page is inert.
 *
 * This was caught in a real browser: /application-status (a form) and
 * /apply/submitted were shipping completely dead before this call existed.
 *
 * Touching `headers()` in the root layout marks every route beneath it
 * dynamic, so all of them receive HTML whose scripts carry the nonce. Caching
 * lives at the data layer instead (see `unstable_cache` in lib/instagram and
 * lib/settings), which is where it actually belongs for a database-driven site.
 *
 * Do not remove this without also removing the nonce from the CSP.
 */
export async function forceDynamicRenderingForCsp(): Promise<void> {
  await headers();
}
