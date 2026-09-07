import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readSupabasePublicConfig } from '@/lib/env';
import type { Database } from '@/types/database';

export type TypedSupabaseClient = SupabaseClient<Database, 'public'>;

/**
 * Request-scoped Supabase client bound to the visitor's session cookies.
 *
 * Every query made through this client is subject to Row Level Security, so it
 * is the client used for all admin *reads*. Even if an authorization check in
 * application code were bypassed, the database would still refuse to return
 * rows the session is not entitled to.
 *
 * Returns null when Supabase is not configured, so the public site can still
 * render on a fresh deployment.
 */
export async function createClient(): Promise<TypedSupabaseClient | null> {
  const config = readSupabasePublicConfig();
  if (!config.configured) return null;

  const cookieStore = await cookies();

  return createServerClient<Database>(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
              path: '/',
            });
          }
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // `updateSession` in the middleware performs the refresh instead.
        }
      },
    },
    auth: {
      flowType: 'pkce',
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: true,
    },
  });
}

/**
 * Same as `createClient` but throws when Supabase is unconfigured. Use inside
 * routes that cannot meaningfully degrade.
 */
export async function requireClient(): Promise<TypedSupabaseClient> {
  const client = await createClient();
  if (!client) {
    throw new Error('Supabase is not configured on this deployment.');
  }
  return client;
}
