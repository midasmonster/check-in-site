import { CircleCheck, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ConfigurationHealth } from '@/lib/env';

/**
 * Deployment configuration health.
 *
 * Reports only whether a credential is PRESENT and which environment variable
 * is missing. It never renders a value, a prefix or a length - knowing that
 * INSTAGRAM_ACCESS_TOKEN is unset is useful; knowing any part of it would not
 * be.
 */
export function ConfigHealth({ health }: { health: ConfigurationHealth }) {
  const checks = [
    {
      key: 'supabase',
      label: 'Database & authentication',
      ok: health.supabase.ok,
      missing: health.supabase.missing,
      remedy:
        'Applications cannot be stored or reviewed until Supabase is configured.',
    },
    {
      key: 'instagram',
      label: 'Instagram Graph API',
      ok: health.instagram.ok,
      missing: health.instagram.missing,
      remedy:
        'The public grid will stay empty until Instagram credentials are set. Everything else works normally.',
    },
    {
      key: 'email',
      label: 'Transactional email',
      ok: health.email.ok,
      missing: health.email.missing,
      remedy:
        'Applicants will not receive a receipt or a decision, and you will not be emailed about new applications. Messages are recorded as skipped rather than lost.',
    },
    {
      key: 'cron',
      label: 'Scheduled job secret',
      ok: health.cron.ok,
      missing: health.cron.missing,
      remedy:
        'Without CRON_SECRET the scheduled endpoints refuse every request, so neither the Instagram sync nor the nightly housekeeping and email retry will run.',
    },
    {
      key: 'hashing',
      label: 'Dedicated hashing salt',
      ok: health.hashing.ok,
      missing: health.hashing.missing,
      remedy:
        'A derived fallback is in use. Set APP_HASH_SALT so request fingerprints are independent of the database key.',
    },
  ];

  const problems = checks.filter((check) => !check.ok);

  return (
    <div className="rounded-xs border border-ink-50/10 bg-ink-925">
      <div className="flex items-center justify-between gap-3 border-b border-ink-50/10 px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-bone">
          Deployment configuration
        </h2>
        <span
          className={cn(
            'font-mono text-[0.625rem] tracking-[0.14em] uppercase',
            problems.length === 0 ? 'text-status-approved' : 'text-status-review'
          )}
        >
          {problems.length === 0
            ? 'All configured'
            : `${problems.length} needs attention`}
        </span>
      </div>

      <ul className="divide-y divide-ink-50/8">
        {checks.map((check) => (
          <li key={check.key} className="flex items-start gap-3.5 px-5 py-4">
            {check.ok ? (
              <CircleCheck
                className="mt-0.5 size-4 shrink-0 text-status-approved"
                aria-hidden="true"
              />
            ) : (
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-status-review"
                aria-hidden="true"
              />
            )}

            <div className="min-w-0">
              <p className="text-[0.875rem] font-medium text-ink-100">
                {check.label}
                <span className="sr-only">
                  {check.ok ? ' — configured' : ' — needs attention'}
                </span>
              </p>

              {!check.ok ? (
                <>
                  <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400">
                    {check.remedy}
                  </p>
                  {check.missing.length > 0 ? (
                    <p className="mt-2 font-mono text-[0.6875rem] break-all text-ink-500">
                      Missing: {check.missing.join(', ')}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
