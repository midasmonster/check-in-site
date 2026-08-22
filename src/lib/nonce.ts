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
