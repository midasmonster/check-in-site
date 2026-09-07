'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Panel, PanelFooter, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { SETTING_LABELS, type SettingsSnapshot } from '@/lib/settings-schema';
import type { Json } from '@/types/database';

type Draft = {
  applications_open: boolean;
  applications_closed_message: string;
  instagram_sync_enabled: boolean;
  instagram_display_limit: number;
  instagram_cache_media: boolean;
  rejection_reason_visible_default: boolean;
  community_rules_version: number;
  site_announcement: string;
};

function toDraft(settings: SettingsSnapshot): Draft {
  return {
    applications_open: settings.applicationsOpen,
    applications_closed_message: settings.applicationsClosedMessage,
    instagram_sync_enabled: settings.instagramSyncEnabled,
    instagram_display_limit: settings.instagramDisplayLimit,
    instagram_cache_media: settings.instagramCacheMedia,
    rejection_reason_visible_default: settings.rejectionReasonVisibleDefault,
    community_rules_version: settings.communityRulesVersion,
    site_announcement: settings.siteAnnouncement ?? '',
  };
}

/**
 * Operational settings.
 *
 * The parent gives this component a `key` derived from the saved values, so a
 * successful save (followed by router.refresh()) remounts it with the new
 * server state instead of syncing props into state from an effect.
 *
 * Only the keys listed here can be written, and the server re-checks that
 * allow-list and coerces each value to its documented type before it touches
 * the database. Every change is written to the audit log with its before and
 * after value. No credential is editable from this screen, by design.
 */
export function SettingsForm({ settings }: { settings: SettingsSnapshot }) {
  const router = useRouter();
  const initial = React.useMemo(() => toDraft(settings), [settings]);

  const [draft, setDraft] = React.useState<Draft>(initial);
  const [pending, setPending] = React.useState(false);

  const dirty = React.useMemo(
    () =>
      (Object.keys(initial) as (keyof Draft)[]).filter(
        (key) => initial[key] !== draft[key]
      ),
    [initial, draft]
  );

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function handleSave() {
    if (dirty.length === 0) return;

    setPending(true);

    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: dirty.map((key) => ({
            key,
            value: (key === 'site_announcement'
              ? draft.site_announcement.trim() || null
              : draft[key]) as Json,
          })),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        toast.error('Settings not saved', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      toast.success(
        `${dirty.length} setting${dirty.length === 1 ? '' : 's'} saved`
      );
      router.refresh();
    } catch {
      toast.error('Could not reach the server');
    } finally {
      setPending(false);
    }
  }

  const toggles: {
    key: keyof Pick<
      Draft,
      | 'applications_open'
      | 'instagram_sync_enabled'
      | 'instagram_cache_media'
      | 'rejection_reason_visible_default'
    >;
  }[] = [
    { key: 'applications_open' },
    { key: 'instagram_sync_enabled' },
    { key: 'instagram_cache_media' },
    { key: 'rejection_reason_visible_default' },
  ];

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Operational settings</PanelTitle>
        <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
          {dirty.length > 0 ? `${dirty.length} unsaved` : 'All saved'}
        </span>
      </PanelHeader>

      <div className="divide-y divide-ink-50/8">
        {toggles.map(({ key }) => {
          const meta = SETTING_LABELS[key];
          return (
            <div
              key={key}
              className="flex items-start justify-between gap-6 px-5 py-5"
            >
              <div className="min-w-0">
                <label
                  htmlFor={key}
                  className="text-[0.9375rem] font-medium text-bone"
                >
                  {meta.title}
                </label>
                <p
                  id={`${key}-help`}
                  className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400"
                >
                  {meta.help}
                </p>
              </div>

              <Switch
                id={key}
                checked={draft[key]}
                describedBy={`${key}-help`}
                onCheckedChange={(value) => set(key, value)}
              />
            </div>
          );
        })}

        {/* Closed message ------------------------------------------- */}
        <div className="px-5 py-5">
          <label
            htmlFor="applications_closed_message"
            className="text-[0.9375rem] font-medium text-bone"
          >
            {SETTING_LABELS.applications_closed_message.title}
          </label>
          <p
            id="applications_closed_message-help"
            className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400"
          >
            {SETTING_LABELS.applications_closed_message.help}
          </p>
          <Input
            id="applications_closed_message"
            aria-describedby="applications_closed_message-help"
            value={draft.applications_closed_message}
            maxLength={300}
            className="mt-3"
            onChange={(event) =>
              set('applications_closed_message', event.target.value)
            }
          />
        </div>

        {/* Announcement --------------------------------------------- */}
        <div className="px-5 py-5">
          <label
            htmlFor="site_announcement"
            className="text-[0.9375rem] font-medium text-bone"
          >
            {SETTING_LABELS.site_announcement.title}
          </label>
          <p
            id="site_announcement-help"
            className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400"
          >
            {SETTING_LABELS.site_announcement.help}
          </p>
          <Input
            id="site_announcement"
            aria-describedby="site_announcement-help"
            value={draft.site_announcement}
            maxLength={200}
            placeholder="Leave empty to hide the banner"
            className="mt-3"
            onChange={(event) => set('site_announcement', event.target.value)}
          />
        </div>

        {/* Numbers --------------------------------------------------- */}
        <div className="grid gap-6 px-5 py-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="instagram_display_limit"
              className="text-[0.9375rem] font-medium text-bone"
            >
              {SETTING_LABELS.instagram_display_limit.title}
            </label>
            <p
              id="instagram_display_limit-help"
              className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400"
            >
              {SETTING_LABELS.instagram_display_limit.help}
            </p>
            <Input
              id="instagram_display_limit"
              aria-describedby="instagram_display_limit-help"
              type="number"
              min={3}
              max={24}
              inputMode="numeric"
              value={draft.instagram_display_limit}
              className="mt-3 max-w-32"
              onChange={(event) =>
                set('instagram_display_limit', Number(event.target.value))
              }
            />
          </div>

          <div>
            <label
              htmlFor="community_rules_version"
              className="text-[0.9375rem] font-medium text-bone"
            >
              {SETTING_LABELS.community_rules_version.title}
            </label>
            <p
              id="community_rules_version-help"
              className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400"
            >
              {SETTING_LABELS.community_rules_version.help}
            </p>
            <Input
              id="community_rules_version"
              aria-describedby="community_rules_version-help"
              type="number"
              min={1}
              max={9999}
              inputMode="numeric"
              value={draft.community_rules_version}
              className="mt-3 max-w-32"
              onChange={(event) =>
                set('community_rules_version', Number(event.target.value))
              }
            />
          </div>
        </div>
      </div>

      <PanelFooter>
        <Button
          variant="ghost"
          disabled={dirty.length === 0 || pending}
          onClick={() => setDraft(initial)}
        >
          Discard changes
        </Button>
        <Button
          loading={pending}
          loadingText="Saving…"
          disabled={dirty.length === 0}
          onClick={handleSave}
        >
          <Save className="size-4" aria-hidden="true" />
          Save settings
        </Button>
      </PanelFooter>
    </Panel>
  );
}
