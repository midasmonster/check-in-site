import { DeltaMark } from '@/components/site/aviation-motion';

/**
 * Optional site-wide notice, driven by the `site_announcement` setting.
 * Renders nothing at all when unset, so it never costs layout space.
 */
export function AnnouncementBar({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <div className="border-b border-ink-50/10 bg-ink-900/95 backdrop-blur-xl">
      <div className="container-page flex items-center justify-center gap-3 py-2.5 text-center">
        <DeltaMark className="hidden shrink-0 text-ink-500 sm:block" />
        <p className="text-[0.8125rem] leading-snug text-ink-200">{message}</p>
      </div>
    </div>
  );
}
