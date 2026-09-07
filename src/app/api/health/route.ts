import { NextResponse } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { isSupabaseConfigured } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/health — liveness and readiness for an uptime monitor.
 *
 * Unauthenticated by design, so it is written to be worth nothing to an
 * attacker: it reports whether the process is up and whether the database
 * answers, and nothing else. No version, no environment names, no
 * configuration detail, no error text, no timings that would fingerprint the
 * deployment. What is genuinely useful for operating the site — which
 * credentials are missing, when the last sync ran, how the mail queue looks —
 * lives behind admin authentication on the dashboard.
 *
 * 200 when the database answers, 503 when it does not, so a monitor can alert
 * on the status code alone.
 */
export async function GET() {
  const headers = {
    'Cache-Control': 'no-store, max-age=0, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow',
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { status: 'degraded', database: false },
      { status: 503, headers }
    );
  }

  try {
    const supabase = createPublicClient();
    if (!supabase) {
      return NextResponse.json(
        { status: 'degraded', database: false },
        { status: 503, headers }
      );
    }

    // The cheapest possible round trip that still proves PostgREST, the
    // database and RLS are all answering: a public settings row, count only.
    const { error } = await supabase
      .from('system_settings')
      .select('key', { count: 'exact', head: true })
      .limit(1);

    if (error) {
      return NextResponse.json(
        { status: 'degraded', database: false },
        { status: 503, headers }
      );
    }

    return NextResponse.json(
      { status: 'ok', database: true },
      { status: 200, headers }
    );
  } catch {
    return NextResponse.json(
      { status: 'degraded', database: false },
      { status: 503, headers }
    );
  }
}
