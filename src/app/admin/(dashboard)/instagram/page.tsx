import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { ArrowUpRight, CircleAlert, CircleCheck, ImageOff, Radar } from 'lucide-react';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { SyncButton } from '@/components/admin/sync-button';
import { PostVisibilityToggle } from '@/components/admin/post-visibility-toggle';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdminPage } from '@/lib/auth';
import { checkTokenHealth } from '@/lib/instagram/client';
import { getAllInstagramPosts, getInstagramSyncSnapshot } from '@/lib/instagram/posts';
import { captionPreview, resolvePostMedia, postAltText } from '@/lib/instagram/media';
import { readConfigurationHealth } from '@/lib/env';
import { getAllSettings } from '@/lib/settings';
import { siteConfig } from '@/lib/site';
import { formatDate, formatDateTime, cn } from '@/lib/utils';
import type { SyncStatus } from '@/types/database';

export const metadata: Metadata = { title: 'Instagram' };
export const dynamic = 'force-dynamic';

const SYNC_STATUS_TONE: Record<SyncStatus, string> = {
  running: 'text-ink-300',
  success: 'text-status-approved',
  partial: 'text-status-review',
  failed: 'text-status-rejected',
};

/**
 * Live credential check.
 *
 * Streams separately because it makes a real call to Meta - the rest of the
 * page must not wait on a third party. It reports only whether the credential
 * works and which account it resolves to; the token itself is never rendered,
 * returned or logged.
 */
async function ConnectionStatus() {
  const health = await checkTokenHealth();

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>API connection</PanelTitle>
        <span
          className={cn(
            'flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.14em] uppercase',
            health.ok ? 'text-status-approved' : 'text-status-rejected'
          )}
        >
          {health.ok ? (
            <CircleCheck className="size-3.5" aria-hidden="true" />
          ) : (
            <CircleAlert className="size-3.5" aria-hidden="true" />
          )}
          {health.ok ? 'Connected' : 'Needs attention'}
        </span>
      </PanelHeader>

      <div className="space-y-4 p-5">
        {health.ok ? (
          <>
            <p className="text-[0.875rem] leading-relaxed text-ink-200">
              The Instagram Graph API is reachable and the access token is
              valid.
            </p>
            {health.username ? (
              <dl className="flex items-baseline justify-between gap-4 rounded-xs border border-ink-50/10 bg-ink-950/40 px-4 py-3">
                <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                  Connected account
                </dt>
                <dd className="font-mono text-[0.8125rem] text-ink-100">
                  @{health.username}
                </dd>
              </dl>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-[0.875rem] leading-relaxed text-ink-200">
              {health.remedy}
            </p>
            {health.message ? (
              <p className="rounded-xs border border-ink-50/10 bg-ink-950/40 px-4 py-3 font-mono text-[0.6875rem] leading-relaxed break-words text-ink-400">
                {health.message}
              </p>
            ) : null}
          </>
        )}

        <p className="text-[0.75rem] leading-relaxed text-ink-600">
          Credentials live only in server environment variables. They are never
          sent to the browser, written to the database, or included in a log
          line — which is also why there is no field here to paste one into.
        </p>
      </div>
    </Panel>
  );
}

function ConnectionStatusSkeleton() {
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>API connection</PanelTitle>
        <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
          Checking…
        </span>
      </PanelHeader>
      <div className="space-y-3 p-5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-12 w-full" />
      </div>
    </Panel>
  );
}

export default async function AdminInstagramPage() {
  await requireAdminPage('/admin/instagram');

  const [snapshot, posts, settings] = await Promise.all([
    getInstagramSyncSnapshot(),
    getAllInstagramPosts(60),
    getAllSettings(),
  ]);

  const config = readConfigurationHealth();

  return (
    <>
      <AdminPageHeader
        title="Instagram"
        description={`Automated mirror of ${siteConfig.instagram.display}. The scheduled job runs roughly every 24 hours; you can also run it on demand.`}
        breadcrumb={[
          { label: 'Dashboard', href: '/admin' },
          { label: 'Instagram', href: '/admin/instagram' },
        ]}
        action={<SyncButton />}
      />

      <AdminPageBody className="space-y-8">
        {!settings.instagramSyncEnabled ? (
          <div className="flex items-start gap-3 rounded-xs border border-status-review/40 bg-status-review/[0.07] px-5 py-4">
            <CircleAlert
              className="mt-0.5 size-4 shrink-0 text-status-review"
              aria-hidden="true"
            />
            <p className="text-[0.875rem] leading-relaxed text-ink-150">
              Automatic synchronisation is switched off in Settings. The
              scheduled job will skip every run until it is turned back on.
              Manual syncs still work.
            </p>
          </div>
        ) : null}

        <div className="grid gap-8 xl:grid-cols-3">
          <div className="min-w-0 space-y-8 xl:col-span-2">
            {/* Sync log ------------------------------------------------ */}
            <Panel>
              <PanelHeader>
                <PanelTitle>Recent sync attempts</PanelTitle>
                <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                  Newest first
                </span>
              </PanelHeader>

              {snapshot.recentLogs.length === 0 ? (
                <EmptyState
                  compact
                  icon={Radar}
                  title="No syncs recorded yet"
                  description={
                    config.instagram.ok
                      ? 'Run one now, or wait for the next scheduled job.'
                      : 'Add the Instagram credentials to the server environment, then run a sync.'
                  }
                  action={config.instagram.ok ? <SyncButton size="sm" /> : undefined}
                />
              ) : (
                <ul className="divide-y divide-ink-50/8">
                  {snapshot.recentLogs.map((log) => (
                    <li key={log.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span
                          className={cn(
                            'font-mono text-[0.625rem] tracking-[0.14em] uppercase',
                            SYNC_STATUS_TONE[log.status]
                          )}
                        >
                          {log.status}
                          <span className="ml-2 text-ink-600">
                            {log.trigger}
                          </span>
                        </span>

                        <time
                          dateTime={log.started_at}
                          className="font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase"
                        >
                          {formatDateTime(log.started_at)}
                        </time>
                      </div>

                      <p className="mt-2 font-mono text-[0.75rem] break-words text-ink-300 tabular-nums">
                        {log.posts_fetched} fetched · {log.posts_created} created
                        · {log.posts_updated} updated
                        {log.duration_ms != null
                          ? ` · ${(log.duration_ms / 1000).toFixed(1)}s`
                          : ''}
                      </p>

                      {log.error_message ? (
                        <p className="mt-2.5 rounded-xs border border-status-rejected/30 bg-status-rejected/[0.06] px-3 py-2.5 text-[0.8125rem] leading-relaxed break-words text-ink-200">
                          {log.error_message}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {/* Published content -------------------------------------- */}
            <Panel>
              <PanelHeader>
                <PanelTitle>Content on the public site</PanelTitle>
                <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                  {snapshot.visiblePosts} of {snapshot.totalPosts} visible
                </span>
              </PanelHeader>

              {posts.length === 0 ? (
                <EmptyState
                  compact
                  icon={ImageOff}
                  title="Nothing synced yet"
                  description="Once a sync succeeds, every mirrored post appears here and you can hide any of them from the public grid."
                />
              ) : (
                <ul className="divide-y divide-ink-50/8">
                  {posts.map((post) => {
                    const media = resolvePostMedia(post);
                    const caption = captionPreview(post.caption, 90);

                    return (
                      <li
                        key={post.id}
                        className={cn(
                          'flex items-center gap-4 px-5 py-4',
                          post.is_hidden && 'opacity-55'
                        )}
                      >
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-xs border border-ink-50/10 bg-ink-900">
                          {media ? (
                            <Image
                              src={media.src}
                              alt={postAltText(post)}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          ) : (
                            <span className="flex h-full items-center justify-center">
                              <ImageOff
                                className="size-4 text-ink-600"
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.875rem] text-ink-100">
                            {caption ?? 'No caption'}
                          </p>
                          <p className="mt-1 font-mono text-[0.625rem] tracking-[0.1em] text-ink-500 uppercase">
                            {formatDate(post.posted_at)} · {post.media_type}
                            {post.cached_media_path ? ' · cached' : ' · cdn only'}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {post.is_hidden ? (
                            <Badge variant="outline">Hidden</Badge>
                          ) : null}

                          <a
                            href={post.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden items-center gap-1 rounded-xs px-2 py-2 font-mono text-[0.625rem] tracking-[0.12em] text-ink-400 uppercase transition-colors hover:text-bone sm:inline-flex"
                          >
                            Open
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                            <span className="sr-only">
                              this post on Instagram (opens in a new tab)
                            </span>
                          </a>

                          <PostVisibilityToggle
                            postId={post.id}
                            hidden={post.is_hidden}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>

          {/* Side column ---------------------------------------------- */}
          <div className="min-w-0 space-y-8">
            <Suspense fallback={<ConnectionStatusSkeleton />}>
              <ConnectionStatus />
            </Suspense>

            <Panel>
              <PanelHeader>
                <PanelTitle>Sync summary</PanelTitle>
              </PanelHeader>

              <dl className="divide-y divide-ink-50/8">
                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Last successful
                  </dt>
                  <dd className="text-right text-[0.8125rem] text-ink-150">
                    {snapshot.lastSuccess
                      ? formatDateTime(
                          snapshot.lastSuccess.finished_at ??
                            snapshot.lastSuccess.started_at
                        )
                      : 'Never'}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Last attempted
                  </dt>
                  <dd className="text-right text-[0.8125rem] text-ink-150">
                    {snapshot.lastAttempt
                      ? formatDateTime(snapshot.lastAttempt.started_at)
                      : 'Never'}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Posts synced
                  </dt>
                  <dd className="font-mono text-[0.8125rem] text-ink-150 tabular-nums">
                    {snapshot.totalPosts}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Graph version
                  </dt>
                  <dd className="font-mono text-[0.8125rem] text-ink-150">
                    {config.instagram.graphVersion ?? '—'}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                    Schedule
                  </dt>
                  <dd className="text-right text-[0.8125rem] text-ink-150">
                    Daily, 03:17 UTC
                  </dd>
                </div>
              </dl>

              <div className="border-t border-ink-50/10 p-5">
                <SyncButton variant="subtle" size="sm" className="w-full" />
              </div>
            </Panel>
          </div>
        </div>
      </AdminPageBody>
    </>
  );
}
