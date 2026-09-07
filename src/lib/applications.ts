import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import type { AdminApplicationsQuery } from '@/lib/validation';
import type {
  ApplicationNoteRow,
  ApplicationRow,
  ApplicationStatus,
  ApplicationStatusHistoryRow,
  AuditLogRow,
} from '@/types/database';

/**
 * Admin-side reads.
 *
 * Reads go through the RLS-bound session client wherever possible, so the
 * database is a second, independent check on authorisation: even if a page
 * forgot its guard, a non-admin session would get zero rows rather than data.
 * The service-role client is used only for the aggregate RPC, which is not
 * expressible through RLS-filtered selects.
 */

/**
 * PostgREST parses the `or=` filter string itself, so these characters would
 * break the expression rather than inject SQL. Removing them keeps a search
 * for `smith, john` behaving sensibly instead of erroring.
 */
function sanitiseSearchTerm(term: string): string {
  return term.replace(/[,()"\\%*]/g, ' ').replace(/\s+/g, ' ').trim();
}

export type ApplicationListResult = {
  rows: ApplicationRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  available: boolean;
};

const EMPTY_LIST: ApplicationListResult = {
  rows: [],
  total: 0,
  page: 1,
  perPage: 25,
  pageCount: 1,
  available: false,
};

export async function listApplications(
  query: AdminApplicationsQuery
): Promise<ApplicationListResult> {
  if (!isSupabaseConfigured()) return EMPTY_LIST;

  const supabase = await createClient();
  if (!supabase) return EMPTY_LIST;

  const offset = (query.page - 1) * query.perPage;

  let request = supabase
    .from('applications')
    .select('*', { count: 'exact' })
    .order(query.sort, { ascending: query.dir === 'asc' })
    // Stable secondary ordering so pagination never repeats or drops a row.
    .order('id', { ascending: true })
    .range(offset, offset + query.perPage - 1);

  if (query.status) request = request.eq('status', query.status);

  if (query.from) request = request.gte('created_at', `${query.from}T00:00:00Z`);
  if (query.to) request = request.lte('created_at', `${query.to}T23:59:59.999Z`);

  const term = query.q ? sanitiseSearchTerm(query.q) : '';
  if (term.length > 0) {
    const like = `%${term}%`;
    request = request.or(
      [
        `reference.ilike.${like}`,
        `full_name.ilike.${like}`,
        `email.ilike.${like}`,
        `instagram_username.ilike.${like}`,
        `location.ilike.${like}`,
        `favourite_airport.ilike.${like}`,
      ].join(',')
    );
  }

  const { data, error, count } = await request;

  if (error) {
    return { ...EMPTY_LIST, page: query.page, perPage: query.perPage, available: true };
  }

  const total = count ?? 0;

  return {
    rows: data ?? [],
    total,
    page: query.page,
    perPage: query.perPage,
    pageCount: Math.max(Math.ceil(total / query.perPage), 1),
    available: true,
  };
}

export type ApplicationDetail = {
  application: ApplicationRow;
  notes: ApplicationNoteRow[];
  history: ApplicationStatusHistoryRow[];
};

export async function getApplicationDetail(
  id: string
): Promise<ApplicationDetail | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const { data: application, error } = await supabase
    .from('applications')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !application) return null;

  const [notesResult, historyResult] = await Promise.all([
    supabase
      .from('application_notes')
      .select('*')
      .eq('application_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('application_status_history')
      .select('*')
      .eq('application_id', id)
      .order('created_at', { ascending: false }),
  ]);

  return {
    application,
    notes: notesResult.data ?? [],
    history: historyResult.data ?? [],
  };
}

export type DashboardStats = {
  total: number;
  pending: number;
  under_review: number;
  approved: number;
  rejected: number;
  today: number;
  last_7_days: number;
  instagram_posts: number;
};

const EMPTY_STATS: DashboardStats = {
  total: 0,
  pending: 0,
  under_review: 0,
  approved: 0,
  rejected: 0,
  today: 0,
  last_7_days: 0,
  instagram_posts: 0,
};

export async function getDashboardStats(): Promise<DashboardStats> {
  if (!isSupabaseConfigured()) return EMPTY_STATS;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('admin_dashboard_stats');

    if (error || !data || typeof data !== 'object') return EMPTY_STATS;

    const record = data as Record<string, unknown>;
    const read = (key: keyof DashboardStats) =>
      typeof record[key] === 'number' ? (record[key] as number) : 0;

    return {
      total: read('total'),
      pending: read('pending'),
      under_review: read('under_review'),
      approved: read('approved'),
      rejected: read('rejected'),
      today: read('today'),
      last_7_days: read('last_7_days'),
      instagram_posts: read('instagram_posts'),
    };
  } catch {
    return EMPTY_STATS;
  }
}

export async function getRecentApplications(
  limit = 6
): Promise<ApplicationRow[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  return data ?? [];
}

export async function getRecentAuditLogs(limit = 12): Promise<AuditLogRow[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  return data ?? [];
}

/**
 * Rows for the CSV export. Bounded so an export can never try to stream the
 * entire table into memory at once.
 */
export async function getApplicationsForExport(
  query: AdminApplicationsQuery,
  max = 5000
): Promise<ApplicationRow[]> {
  const result = await listApplications({
    ...query,
    page: 1,
    perPage: 100,
  });

  if (!result.available) return [];

  const rows: ApplicationRow[] = [...result.rows];
  const pages = Math.min(result.pageCount, Math.ceil(max / 100));

  for (let page = 2; page <= pages; page += 1) {
    const next = await listApplications({ ...query, page, perPage: 100 });
    rows.push(...next.rows);
    if (rows.length >= max) break;
  }

  return rows.slice(0, max);
}

export const STATUS_TRANSITION_LABELS: Record<ApplicationStatus, string> = {
  pending: 'Reset to Pending',
  under_review: 'Set Under Review',
  approved: 'Approve',
  rejected: 'Reject',
};
