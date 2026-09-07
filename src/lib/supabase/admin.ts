import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireSupabaseAdminConfig } from '@/lib/env';
import type { Database } from '@/types/database';

let cached: SupabaseClient<Database, 'public'> | null = null;

/**
 * Service-role client. BYPASSES Row Level Security.
 *
 * Rules for using it, enforced by review rather than by the type system:
 *   1. Never construct it inside a client component (`server-only` prevents it).
 *   2. Never call it before the request has been authorised — the guards in
 *      `src/lib/auth.ts` must have run and returned an admin.
 *   3. Prefer the RLS-bound client from `./server` for reads. This client is
 *      for privileged writes (RPCs) and for anonymous submission, where there
 *      is no session to bind to.
 */
export function createAdminClient(): SupabaseClient<Database, 'public'> {
  if (cached) return cached;

  const config = requireSupabaseAdminConfig();

  cached = createClient<Database>(config.url, config.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { 'X-Client-Info': 'v1-spotting-server' },
    },
  });

  return cached;
}
