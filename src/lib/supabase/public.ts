import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readSupabasePublicConfig } from '@/lib/env';
import type { Database } from '@/types/database';

let cached: SupabaseClient<Database, 'public'> | null = null;

/**
 * Anonymous, session-less Supabase client.
 *
 * Identical privileges to a visitor's browser - Row Level Security applies in
 * full. Because it reads no cookies it is safe to call inside `unstable_cache`,
 * which is how public content (Instagram posts, public settings) is cached
 * across requests without every visitor hitting the database.
 */
export function createPublicClient(): SupabaseClient<Database, 'public'> | null {
  if (cached) return cached;

  const config = readSupabasePublicConfig();
  if (!config.configured) return null;

  cached = createSupabaseClient<Database>(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: { headers: { 'X-Client-Info': 'v1-spotting-public' } },
  });

  return cached;
}
