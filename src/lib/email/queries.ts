import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import type { EmailDeliveryRow } from '@/types/database';

/**
 * Admin-side reads of the mail log.
 *
 * The list goes through the RLS-bound session client, so the database is a
 * second, independent check on authorisation — a page that forgot its guard
 * gets zero rows rather than everybody's email addresses. The aggregate uses
 * the service-role client because a count across statuses is not expressible
 * as an RLS-filtered select.
 */

export type EmailStats = {
  pending: number;
  sent: number;
  failed: number;
  skipped: number;
  sent_7_days: number;
  oldest_pending: string | null;
};

const EMPTY_STATS: EmailStats = {
  pending: 0,
  sent: 0,
  failed: 0,
  skipped: 0,
  sent_7_days: 0,
  oldest_pending: null,
};

export async function getEmailStats(): Promise<EmailStats> {
  if (!isSupabaseConfigured()) return EMPTY_STATS;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('admin_email_stats');

    if (error || !data || typeof data !== 'object') return EMPTY_STATS;

    const record = data as Record<string, unknown>;
    const num = (key: keyof EmailStats) =>
      typeof record[key] === 'number' ? (record[key] as number) : 0;

    return {
      pending: num('pending'),
      sent: num('sent'),
      failed: num('failed'),
      skipped: num('skipped'),
      sent_7_days: num('sent_7_days'),
      oldest_pending:
        typeof record.oldest_pending === 'string' ? record.oldest_pending : null,
    };
  } catch {
    return EMPTY_STATS;
  }
}

export async function getRecentEmailDeliveries(
  limit = 8
): Promise<EmailDeliveryRow[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('email_deliveries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  return data ?? [];
}
