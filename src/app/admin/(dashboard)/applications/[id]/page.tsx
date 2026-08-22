import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  History,
  Mail,
  MapPin,
  User,
} from 'lucide-react';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { ReviewActions } from '@/components/admin/review-actions';
import { NotesPanel } from '@/components/admin/notes-panel';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { requireAdminPage } from '@/lib/auth';
import { getApplicationDetail } from '@/lib/applications';
import { getAllSettings } from '@/lib/settings';
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit';
import { APPLICATION_STATUS_LABELS } from '@/types/database';
import { formatDateTime } from '@/lib/utils';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { title: 'Application' };

  const detail = await getApplicationDetail(parsed.data);
  return {
    title: detail ? `${detail.application.reference}` : 'Application',
    robots: { index: false, follow: false },
  };
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5 px-5 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
      <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase sm:pt-0.5">
        {label}
      </dt>
      <dd className="text-[0.9375rem] leading-relaxed text-ink-150">
        {children}
      </dd>
    </div>
  );
}

export default async function AdminApplicationReviewPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) notFound();

  const session = await requireAdminPage(`/admin/applications/${parsedId.data}`);
  const [detail, settings] = await Promise.all([
    getApplicationDetail(parsedId.data),
    getAllSettings(),
  ]);

  if (!detail) notFound();

  const { application, notes, history } = detail;

  // Viewing an application is itself an auditable event: it records who read
  // an applicant's personal information and when.
  await recordAudit({
    action: AUDIT_ACTIONS.applicationViewed,
    actorId: session.userId,
    actorEmail: session.email,
    entityType: 'application',
    entityId: application.id,
    metadata: { reference: application.reference },
  });

  return (
    <>
      <AdminPageHeader
        title={application.full_name}
        description={`${application.reference} · submitted ${formatDateTime(application.created_at)}`}
        breadcrumb={[
          { label: 'Dashboard', href: '/admin' },
          { label: 'Applications', href: '/admin/applications' },
          {
            label: application.reference,
            href: `/admin/applications/${application.id}`,
          },
        ]}
        action={
          <div className="flex items-center gap-3">
            <StatusBadge status={application.status} pulse />
            <Button asChild variant="subtle" size="sm">
              <Link href="/admin/applications">
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back to list
              </Link>
            </Button>
          </div>
        }
      />

      <AdminPageBody>
        <div className="grid gap-8 xl:grid-cols-3">
          {/* Submitted information ---------------------------------- */}
          <div className="min-w-0 space-y-8 xl:col-span-2">
            <Panel>
              <PanelHeader>
                <PanelTitle>Personal</PanelTitle>
              </PanelHeader>
              <dl className="divide-y divide-ink-50/8">
                <DetailRow label="Full name">
                  <span className="inline-flex items-center gap-2">
                    <User className="size-3.5 text-ink-500" aria-hidden="true" />
                    {application.full_name}
                  </span>
                </DetailRow>

                <DetailRow label="Email">
                  <a
                    href={`mailto:${application.email}`}
                    className="inline-flex items-center gap-2 rounded-xs text-ink-100 underline decoration-ink-50/25 underline-offset-4 transition-colors hover:text-bone hover:decoration-bone"
                  >
                    <Mail className="size-3.5 text-ink-500" aria-hidden="true" />
                    {application.email}
                  </a>
                </DetailRow>

                <DetailRow label="Instagram">
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(application.instagram_username)}/`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 rounded-xs text-ink-100 underline decoration-ink-50/25 underline-offset-4 transition-colors hover:text-bone hover:decoration-bone"
                  >
                    @{application.instagram_username}
                    <ArrowUpRight className="size-3 opacity-60" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </DetailRow>

                <DetailRow label="Location">
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="size-3.5 text-ink-500" aria-hidden="true" />
                    {application.location}
                  </span>
                </DetailRow>
              </dl>
            </Panel>

            <Panel>
              <PanelHeader>
                <PanelTitle>Aviation background</PanelTitle>
              </PanelHeader>
              <dl className="divide-y divide-ink-50/8">
                <DetailRow label="Spotting experience">
                  {application.spotting_experience}
                </DetailRow>
                <DetailRow label="Photography experience">
                  {application.photography_experience}
                </DetailRow>
                <DetailRow label="Favourite airport">
                  {application.favourite_airport}
                </DetailRow>
                <DetailRow label="Favourite aircraft">
                  {application.favourite_aircraft}
                </DetailRow>
                <DetailRow label="Equipment">{application.equipment}</DetailRow>
              </dl>
            </Panel>

            <Panel>
              <PanelHeader>
                <PanelTitle>About the applicant</PanelTitle>
              </PanelHeader>
              <dl className="divide-y divide-ink-50/8">
                <DetailRow label="About them">
                  <span className="whitespace-pre-line">
                    {application.about_you}
                  </span>
                </DetailRow>
                <DetailRow label="Why they want to join">
                  <span className="whitespace-pre-line">
                    {application.why_join}
                  </span>
                </DetailRow>
                <DetailRow label="What they can bring">
                  <span className="whitespace-pre-line">
                    {application.contribution}
                  </span>
                </DetailRow>
              </dl>
            </Panel>

            <NotesPanel applicationId={application.id} notes={notes} />
          </div>

          {/* Actions and history ------------------------------------- */}
          <div className="min-w-0 space-y-8">
            <Panel>
              <PanelHeader>
                <PanelTitle>Decision</PanelTitle>
                <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                  {APPLICATION_STATUS_LABELS[application.status]}
                </span>
              </PanelHeader>

              <div className="p-5">
                <ReviewActions
                  applicationId={application.id}
                  reference={application.reference}
                  applicantName={application.full_name}
                  status={application.status}
                  currentReason={application.rejection_reason}
                  reasonVisible={application.rejection_reason_visible}
                  reasonVisibleDefault={settings.rejectionReasonVisibleDefault}
                />

                {application.status === 'rejected' &&
                application.rejection_reason ? (
                  <div className="mt-5 rounded-xs border border-ink-50/12 bg-ink-950/50 p-4">
                    <p className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                      Recorded reason
                      {application.rejection_reason_visible
                        ? ' · visible to applicant'
                        : ' · internal only'}
                    </p>
                    <p className="mt-2 text-[0.875rem] leading-relaxed whitespace-pre-line text-ink-200">
                      {application.rejection_reason}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="border-t border-ink-50/10 px-5 py-4">
                <dl className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                      Rules version accepted
                    </dt>
                    <dd className="font-mono text-[0.75rem] text-ink-200 tabular-nums">
                      v{application.rules_version}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                      Last updated
                    </dt>
                    <dd className="text-right font-mono text-[0.75rem] text-ink-200">
                      {formatDateTime(application.updated_at)}
                    </dd>
                  </div>
                  {application.reviewed_at ? (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                        Last reviewed
                      </dt>
                      <dd className="text-right font-mono text-[0.75rem] text-ink-200">
                        {formatDateTime(application.reviewed_at)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </Panel>

            <Panel>
              <PanelHeader>
                <PanelTitle>Status history</PanelTitle>
              </PanelHeader>

              {history.length === 0 ? (
                <EmptyState
                  compact
                  icon={History}
                  title="No transitions recorded"
                  description="Every status change from here on will be listed with who made it and when."
                />
              ) : (
                <ol className="divide-y divide-ink-50/8">
                  {history.map((entry) => (
                    <li key={entry.id} className="px-5 py-4">
                      <p className="text-[0.875rem] text-ink-100">
                        {entry.previous_status ? (
                          <>
                            <span className="text-ink-400">
                              {APPLICATION_STATUS_LABELS[entry.previous_status]}
                            </span>
                            <span className="mx-2 text-ink-600" aria-hidden="true">
                              &rarr;
                            </span>
                            <span className="text-bone">
                              {APPLICATION_STATUS_LABELS[entry.new_status]}
                            </span>
                          </>
                        ) : (
                          <span className="text-bone">
                            {APPLICATION_STATUS_LABELS[entry.new_status]}
                          </span>
                        )}
                      </p>

                      <p className="mt-1.5 font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase">
                        {formatDateTime(entry.created_at)}
                        {entry.changed_by_email
                          ? ` · ${entry.changed_by_email}`
                          : ' · system'}
                      </p>

                      {entry.reason ? (
                        <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-400">
                          {entry.reason}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>
        </div>
      </AdminPageBody>
    </>
  );
}
