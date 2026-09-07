import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';

/**
 * Refreshes the Supabase auth session on every request and reports whether
 * one exists.
 *
 * Session cookies are HttpOnly, so the browser cannot read or refresh them —
 * which is the point. This middleware is the only thing that rotates them, and
 * `getUser()` (not `getSession()`) is used deliberately: it validates the token
 * against the Auth server rather than trusting whatever the cookie contains.
 *
 * Note this returns only "is there a signed-in user", never "is this an
 * admin". Admin authority is decided in `src/lib/auth.ts` against the database.
 * Middleware is a convenience redirect, not the security boundary.
 */
export async function updateSession(
  request: NextRequest,
  response: NextResponse
): Promise<{ hasUser: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !anonKey) return { hasUser: false };

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
          });
        }
      },
    },
  });

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return { hasUser: Boolean(user) };
  } catch {
    return { hasUser: false };
  }
}
