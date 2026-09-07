import Link from 'next/link';
import { ArrowRight, Inbox, RefreshCw, ScrollText } from 'lucide-react';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { StatCard } from '@/components/admin/stat-card';
import { ConfigHealth } from '@/components/admin/config-health';
import { EmailPanel } from '@/components/admin/email-panel';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { requireAdminPage } from '@/lib/auth';
import {
  getDashboardStats,
  getRecentApplications,
  getRecentAuditLogs,
} from '@/lib/applications';
import { getInstagramSyncSnapshot } from '@/lib/instagram/posts';
import { getEmailStats, getRecentEmailDeliveries } from '@/lib/email/queries';
import { readConfigurationHealth } from '@/lib/env';
import { auditActionLabel } from '@/lib/audit';
import { formatDate, formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  await requireAdminPage('/admin');

  const [stats, recent, auditLogs, instagram, emailStats, emailDeliveries] =
    await Promise.all([
      getDashboardStats(),
      getRecentApplications(6),
      getRecentAuditLogs(8),
      getInstagramSyncSnapshot(),
      getEmailStats(),
      getRecentEmailDeliveries(6),
    ]);

  const health = readConfigurationHealth();

  const syncState = !health.instagram.ok
    ? { label: 'Not configured', tone: 'text-ink-400' }
    : instagram.lastAttempt?.status === 'failed'
      ? { label: 'Needs attention', tone: 'text-status-rejected' }
      : instagram.lastAttempt?.status === 'partial'
        ? { label: 'Partial', tone: 'text-status-review' }
        : instagram.lastSuccess
          ? { label: 'Connected', tone: 'text-status-approved' }
          : { label: 'Awaiting first sync', tone: 'text-status-review' };

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Applications at a glance, plus the health of the automated Instagram sync."
        action={
          <Button asChild>
            <Link href="/admin/applications">
              Review applications
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <AdminPageBody className="space-y-8">
        {/* Counters -------------------------------------------------- */}
        <section aria-labelledby="counters">
          <h2 id="counters" className="sr-only">
            Application counts
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Total applications"
              value={stats.total}
              emphasis
              href="/admin/applications"
            />
            <StatCard
              label="New today"
              value={stats.today}
              hint={`${stats.last_7_days} in the last 7 days`}
              emphasis
            />
            <StatCard
              label="Awaiting a decision"
              value={stats.pending + stats.under_review}
              hint="Pending plus under review"
              emphasis
              href="/admin/applications?status=pending"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Pending review"
              value={stats.pending}
              accent="pending"
              href="/admin/applications?status=pending"
            />
            <StatCard
              label="Under review"
              value={stats.under_review}
              accent="review"
              href="/admin/applications?status=under_review"
            />
            <StatCard
              label="Approved"
              value={stats.approved}
              accent="approved"
              href="/admin/applications?status=approved"
            />
            <StatCard
              label="Rejected"
              value={stats.rejected}
              accent="rejected"
              href="/admin/applications?status=rejected"
            />
          </div>
        </section>

        <div className="grid gap-8 xl:grid-cols-3">
          {/* Recent applications ------------------------------------- */}
          <section className="min-w-0 xl:col-span-2">
            <Panel>
              <PanelHeader>
                <PanelTitle>Latest applications</PanelTitle>
                <Link
                  href="/admin/applications"
                  className="rounded-xs font-mono text-[0.625rem] tracking-[0.16em] text-ink-400 uppercase transition-colors hover:text-bone"
                >
                  View all
                </Link>
              </PanelHeader>

              {recent.length === 0 ? (
                <EmptyState
                  compact
                  icon={Inbox}
                  title="No applications yet"
                  description="When someone applies through the public site they will appear here immediately."
                />
              ) : (
                <ul className="divide-y divide-ink-50/8">
                  {recent.map((application) => (
                    <li key={application.id}>
                      <Link
                        href={`/admin/applications/${application.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-ink-50/[0.035] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bone"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[0.9375rem] font-medium text-bone">
                            {application.full_name}
                          </p>
                          <p className="mt-1 truncate font-mono text-[0.6875rem] text-ink-500">
                            {application.reference} · @
                            {application.instagram_username} ·{' '}
                            {application.location}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-4">
                          <span className="hidden font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase sm:inline">
                            {formatDate(application.created_at)}
                          </span>
                          <StatusBadge status={application.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </section>

          {/* Side column --------------------------------------------- */}
          <div className="min-w-0 space-y-8">
            <Panel>
              <PanelHeader>
                <PanelTitle>Instagram sync</PanelTitle>
                <span
                  className={`font-mono text-[0.625rem] tracking-[0.14em] uppercase ${syncState.tone}`}
                >
                  {syncState.label}
                </span>
              </PanelHeader>

              <dl className="divide-y divide-ink-50/8">
                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Last successful
                  </dt>
                  <dd className="text-right text-[0.8125rem] text-ink-150">
                    {instagram.lastSuccess
                      ? formatDateTime(
                          instagram.lastSuccess.finished_at ??
                            instagram.lastSuccess.started_at
                        )
                      : 'Never'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Last attempt
                  </dt>
                  <dd className="text-right text-[0.8125rem] text-ink-150">
                    {instagram.lastAttempt
                      ? formatDateTime(instagram.lastAttempt.started_at)
                      : 'Never'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Posts published
                  </dt>
                  <dd className="text-right font-mono text-[0.8125rem] text-ink-150 tabular-nums">
                    {instagram.visiblePosts} / {instagram.totalPosts}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-ink-50/10 px-5 py-4">
                <Button asChild variant="subtle" size="sm" className="w-full">
                  <Link href="/admin/instagram">
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Manage Instagram sync
                  </Link>
                </Button>
              </div>
            </Panel>

            <EmailPanel
              stats={emailStats}
              deliveries={emailDeliveries}
              configured={health.email.ok}
            />

            <ConfigHealth health={health} />
          </div>
        </div>

        {/* Audit ----------------------------------------------------- */}
        <section>
          <Panel>
            <PanelHeader>
              <PanelTitle>Recent administrative activity</PanelTitle>
              <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                Audit log
              </span>
            </PanelHeader>

            {auditLogs.length === 0 ? (
              <EmptyState
                compact
                icon={ScrollText}
                title="Nothing logged yet"
                description="Sign-ins, application decisions, notes, deletions, syncs and settings changes all appear here."
              />
            ) : (
              <ul className="divide-y divide-ink-50/8">
                {auditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <span className="text-[0.875rem] text-ink-100">
                        {auditActionLabel(entry.action)}
                      </span>
                      {entry.actor_email ? (
                        <span className="ml-2 font-mono text-[0.6875rem] text-ink-500">
                          {entry.actor_email}
                        </span>
                      ) : null}
                    </div>
                    <time
                      dateTime={entry.created_at}
                      className="font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase"
                    >
                      {formatDateTime(entry.created_at)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </section>
      </AdminPageBody>
    </>
  );
}
