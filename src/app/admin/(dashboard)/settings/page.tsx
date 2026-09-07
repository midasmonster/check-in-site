import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { SettingsForm } from '@/components/admin/settings-form';
import { AdminsPanel } from '@/components/admin/admins-panel';
import { ConfigHealth } from '@/components/admin/config-health';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { requireAdminPage } from '@/lib/auth';
import { getAllSettings } from '@/lib/settings';
import { readConfigurationHealth } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import type { AdminProfileRow } from '@/types/database';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

async function loadAdmins(): Promise<AdminProfileRow[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('admin_profiles')
      .select('*')
      .order('role', { ascending: true })
      .order('email', { ascending: true });

    return data ?? [];
  } catch {
    return [];
  }
}

export default async function AdminSettingsPage() {
  const session = await requireAdminPage('/admin/settings');

  const [settings, admins] = await Promise.all([getAllSettings(), loadAdmins()]);
  const health = readConfigurationHealth();

  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Operational switches for the public site and the sync job. Credentials are not editable here — they live only in the server environment."
        breadcrumb={[
          { label: 'Dashboard', href: '/admin' },
          { label: 'Settings', href: '/admin/settings' },
        ]}
      />

      <AdminPageBody className="space-y-8">
        <div className="grid gap-8 xl:grid-cols-3">
          <div className="min-w-0 space-y-8 xl:col-span-2">
            {/* Keyed on the saved values so a successful save remounts the
                form with fresh server state. */}
            <SettingsForm key={JSON.stringify(settings)} settings={settings} />

            <AdminsPanel
              admins={admins}
              currentUserId={session.userId}
              canManage={session.isSuperAdmin}
            />
          </div>

          <div className="min-w-0 space-y-8">
            <ConfigHealth health={health} />

            <Panel>
              <PanelHeader>
                <PanelTitle>Where secrets live</PanelTitle>
              </PanelHeader>

              <div className="space-y-4 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-ink-500"
                    aria-hidden="true"
                  />
                  <p className="text-[0.8125rem] leading-relaxed text-ink-400">
                    Access tokens, the service role key and the cron secret are
                    read from server environment variables only. There is no
                    screen in this console that displays them and no endpoint
                    that returns them — that is deliberate, and it is why
                    rotating a credential means changing it in your hosting
                    provider and redeploying.
                  </p>
                </div>

                <ul className="space-y-2 border-t border-ink-50/10 pt-4 font-mono text-[0.6875rem] text-ink-500">
                  <li>SUPABASE_SERVICE_ROLE_KEY</li>
                  <li>INSTAGRAM_ACCESS_TOKEN</li>
                  <li>INSTAGRAM_USER_ID</li>
                  <li>CRON_SECRET</li>
                  <li>APP_HASH_SALT</li>
                </ul>

                <p className="text-[0.75rem] leading-relaxed text-ink-600">
                  Names only. Values are never rendered, logged or returned by
                  any API in this application.
                </p>
              </div>
            </Panel>
          </div>
        </div>
      </AdminPageBody>
    </>
  );
}
