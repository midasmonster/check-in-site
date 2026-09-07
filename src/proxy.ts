import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

/**
 * Network proxy (formerly `middleware`). Runs on every request that renders
 * HTML or hits an API route.
 *
 * Two jobs:
 *   1. Build a per-request Content-Security-Policy carrying a fresh nonce.
 *   2. Refresh the Supabase session cookie and bounce unauthenticated traffic
 *      away from the admin console.
 *
 * The redirect in (2) is a CONVENIENCE, not the security boundary. Every admin
 * page calls `requireAdminPage()`, every admin API route calls
 * `requireAdminApi()`, and every table is behind RLS. Removing this proxy
 * would make the console uglier to use, not less secure.
 */

const isProduction = process.env.NODE_ENV === 'production';

function supabaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function buildCsp(nonce: string): string {
  const supabase = supabaseOrigin();

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],

    // strict-dynamic lets Next's nonce'd bootstrap load the chunks it needs
    // without whitelisting a CDN. 'unsafe-inline' is kept only as a fallback
    // for browsers that do not understand strict-dynamic; those that do
    // ignore it entirely.
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      "'unsafe-inline'",
      // The dev server needs eval for hot reloading. Never in production.
      ...(isProduction ? [] : ["'unsafe-eval'"]),
    ],

    // Next injects small inline style attributes; there is no nonce-based
    // alternative that does not break the framework.
    'style-src': ["'self'", "'unsafe-inline'"],

    'img-src': [
      "'self'",
      'data:',
      'blob:',
      'https://*.cdninstagram.com',
      'https://*.fbcdn.net',
      ...(supabase ? [supabase] : []),
    ],

    'media-src': ["'self'", 'https://*.cdninstagram.com', 'https://*.fbcdn.net'],

    // Fonts are self-hosted by next/font, so no third-party font origin.
    'font-src': ["'self'", 'data:'],

    'connect-src': [
      "'self'",
      ...(supabase ? [supabase, supabase.replace(/^https:/, 'wss:')] : []),
      ...(isProduction ? [] : ['ws:', 'http://localhost:*']),
    ],

    'frame-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
  };

  const policy = Object.entries(directives)
    .map(([directive, values]) => `${directive} ${values.join(' ')}`)
    .join('; ');

  return isProduction ? `${policy}; upgrade-insecure-requests` : policy;
}

export default async function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = buildCsp(nonce);

  // Next reads the nonce off the *request* CSP header and stamps it onto its
  // own inline scripts, so it must be set on both request and response.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('content-security-policy', csp);
  response.headers.set('x-nonce', nonce);

  const { pathname } = request.nextUrl;

  // Only the admin area needs a session; the public site must never trigger an
  // auth round trip.
  const isAdminArea = pathname.startsWith('/admin');
  const isAdminApi = pathname.startsWith('/api/admin');

  if (!isAdminArea && !isAdminApi) return response;

  const { hasUser } = await updateSession(request, response);

  // The login page and the session endpoint must stay reachable signed-out.
  if (pathname === '/admin/login' || pathname === '/api/admin/session') {
    return response;
  }

  if (!hasUser) {
    // API routes answer with their own 401 from requireAdminApi(); redirecting
    // an XHR to an HTML page would just confuse the client.
    if (isAdminApi) return response;

    const loginUrl = new URL('/admin/login', request.url);
    if (pathname !== '/admin') {
      loginUrl.searchParams.set('next', pathname);
    }

    const redirect = NextResponse.redirect(loginUrl);
    // Carry the security headers and any refreshed cookies onto the redirect.
    for (const [key, value] of response.headers) {
      if (key === 'location') continue;
      redirect.headers.set(key, value);
    }
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }

    return redirect;
  }

  return response;
}

export const config = {
  /*
   * Everything except the immutable build output and the static brand assets.
   * Those are served straight from the CDN and pick up their static security
   * headers from next.config.ts instead.
   */
  matcher: [
    '/((?!_next/static|_next/image|brand/|favicon.ico).*)',
  ],
};
