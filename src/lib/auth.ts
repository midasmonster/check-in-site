import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ApiError } from '@/lib/api';
import type { AdminProfileRow, AdminRole } from '@/types/database';

/**
 * Server-side authorization.
 *
 * Authority comes from exactly one place: an active row in `admin_profiles`
 * whose id matches the Supabase-verified session user. No JWT claim, no
 * cookie value, no request header and no client-supplied flag is ever
 * consulted.
 *
 * `getSession()` calls `supabase.auth.getUser()`, which validates the access
 * token against the Auth server rather than trusting the cookie's contents.
 */

export type AdminSession = {
  userId: string;
  email: string;
  profile: AdminProfileRow;
  isSuperAdmin: boolean;
};

/**
 * Resolves the current admin session, or null.
 *
 * Wrapped in React's `cache` so a page that checks authorization and then
 * renders several server components performs one auth round trip per request.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  // RLS allows a session to read its own admin_profiles row; a non-admin
  // simply gets nothing back.
  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) return null;

  return {
    userId: user.id,
    email: profile.email,
    profile,
    isSuperAdmin: profile.role === 'super_admin',
  };
});

/** For pages: redirect to the login screen, preserving where they were going. */
export async function requireAdminPage(returnTo?: string): Promise<AdminSession> {
  const session = await getAdminSession();
  if (session) return session;

  const target = returnTo && returnTo.startsWith('/admin')
    ? `/admin/login?next=${encodeURIComponent(returnTo)}`
    : '/admin/login';

  redirect(target);
}

export async function requireSuperAdminPage(
  returnTo?: string
): Promise<AdminSession> {
  const session = await requireAdminPage(returnTo);
  if (!session.isSuperAdmin) redirect('/admin?denied=super_admin');
  return session;
}

/**
 * For API routes. Throws an ApiError rather than redirecting, so every
 * endpoint is independently protected even when called directly with curl.
 */
export async function requireAdminApi(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new ApiError('unauthorized');
  return session;
}

export async function requireSuperAdminApi(): Promise<AdminSession> {
  const session = await requireAdminApi();
  if (!session.isSuperAdmin) throw new ApiError('forbidden');
  return session;
}

export function hasRole(session: AdminSession, role: AdminRole): boolean {
  if (role === 'admin') return true;
  return session.isSuperAdmin;
}
