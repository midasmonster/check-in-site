import { MailCheck } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { EMAIL_KIND_LABELS } from '@/lib/email/templates';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { EmailDeliveryRow, EmailStatus } from '@/types/database';
import type { EmailStats } from '@/lib/email/queries';

/**
 * Outbound mail, as an operator needs to see it.
 *
 * The recipient is shown in full: these are addresses applicants gave us and
 * that already appear on the application itself, so masking here would only
 * make a delivery problem harder to diagnose without protecting anything.
 *
 * `last_error` is rendered for failed messages because that is the whole point
 * of the panel — it has already been through `redactSecrets` on the way into
 * the database, so no API key can surface here.
 */

const STATUS_TONE: Record<EmailStatus, string> = {
  sent: 'text-status-approved',
  pending: 'text-status-review',
  failed: 'text-status-rejected',
  skipped: 'text-ink-400',
};

const STATUS_LABEL: Record<EmailStatus, string> = {
  sent: 'Sent',
  pending: 'Queued',
  failed: 'Failed',
  skipped: 'Skipped',
};

export function EmailPanel({
  stats,
  deliveries,
  configured,
}: {
  stats: EmailStats;
  deliveries: EmailDeliveryRow[];
  configured: boolean;
}) {
  const state = !configured
    ? { label: 'Not configured', tone: 'text-ink-400' }
    : stats.failed > 0
      ? { label: `${stats.failed} failed`, tone: 'text-status-rejected' }
      : stats.pending > 0
        ? { label: `${stats.pending} queued`, tone: 'text-status-review' }
        : { label: 'Delivering', tone: 'text-status-approved' };

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Email</PanelTitle>
        <span
          className={cn(
            'font-mono text-[0.625rem] tracking-[0.14em] uppercase',
            state.tone
          )}
        >
          {state.label}
        </span>
      </PanelHeader>

      <dl className="grid grid-cols-3 divide-x divide-ink-50/8 border-b border-ink-50/10">
        {(
          [
            ['Sent, 7 days', stats.sent_7_days],
            ['Queued', stats.pending],
            ['Failed', stats.failed],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="min-w-0 px-5 py-4">
            <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
              {label}
            </dt>
            <dd className="mt-1.5 font-mono text-xl text-bone tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {deliveries.length === 0 ? (
        <EmptyState
          compact
          icon={MailCheck}
          title="Nothing sent yet"
          description="Application receipts, approval and rejection messages, and new-application alerts all appear here once the first one goes out."
        />
      ) : (
        <ul className="divide-y divide-ink-50/8">
          {deliveries.map((delivery) => (
            <li key={delivery.id} className="min-w-0 px-5 py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="min-w-0 text-[0.875rem] text-ink-100">
                  {EMAIL_KIND_LABELS[delivery.kind] ?? delivery.kind}
                </p>
                <span
                  className={cn(
                    'font-mono text-[0.625rem] tracking-[0.12em] uppercase',
                    STATUS_TONE[delivery.status]
                  )}
                >
                  {STATUS_LABEL[delivery.status]}
                  {delivery.status === 'failed' && delivery.attempts > 1
                    ? ` · ${delivery.attempts} attempts`
                    : ''}
                </span>
              </div>

              <p className="mt-1 truncate font-mono text-[0.6875rem] text-ink-500">
                {delivery.recipient} ·{' '}
                {formatDateTime(delivery.sent_at ?? delivery.created_at)}
              </p>

              {delivery.status === 'failed' && delivery.last_error ? (
                <p className="mt-1.5 text-[0.75rem] leading-relaxed break-words text-ink-400">
                  {delivery.last_error}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
