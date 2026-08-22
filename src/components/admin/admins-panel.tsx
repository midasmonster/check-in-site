'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { formatDateTime } from '@/lib/utils';
import type { AdminProfileRow, AdminRole } from '@/types/database';

/**
 * Administrator directory.
 *
 * Visible to every administrator (so it is clear who has access) but editable
 * only by super admins - and "editable" here is a UI affordance: the API and
 * the SQL function both re-check the caller's role, so hiding the controls is
 * presentation, not protection.
 */
export function AdminsPanel({
  admins,
  currentUserId,
  canManage,
}: {
  admins: AdminProfileRow[];
  currentUserId: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  async function update(
    admin: AdminProfileRow,
    next: { role?: AdminRole; isActive?: boolean }
  ) {
    setPendingId(admin.id);

    try {
      const response = await fetch(`/api/admin/admins/${admin.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: next.role ?? admin.role,
          isActive: next.isActive ?? admin.is_active,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        toast.error('Could not update that administrator', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      toast.success('Administrator updated', { description: admin.email });
      router.refresh();
    } catch {
      toast.error('Could not reach the server');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Administrators</PanelTitle>
        <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
          {canManage ? 'Super admin controls' : 'Read only'}
        </span>
      </PanelHeader>

      <ul className="divide-y divide-ink-50/8">
        {admins.map((admin) => {
          const isSelf = admin.id === currentUserId;
          const busy = pendingId === admin.id;

          return (
            <li
              key={admin.id}
              className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-[0.9375rem] font-medium text-bone">
                  {admin.full_name ?? admin.email}
                  {isSelf ? (
                    <span className="ml-2 font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
                      You
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 truncate font-mono text-[0.6875rem] text-ink-500">
                  {admin.email}
                  {admin.last_login_at
                    ? ` · last signed in ${formatDateTime(admin.last_login_at)}`
                    : ' · never signed in'}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {canManage ? (
                  <>
                    <Select
                      aria-label={`Role for ${admin.email}`}
                      value={admin.role}
                      disabled={busy || isSelf}
                      className="h-9 w-40 text-[0.8125rem]"
                      onChange={(event) =>
                        update(admin, { role: event.target.value as AdminRole })
                      }
                    >
                      <option value="admin">Admin</option>
                      <option value="super_admin">Super Admin</option>
                    </Select>

                    <label className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase">
                      Active
                      <Switch
                        checked={admin.is_active}
                        disabled={busy || isSelf}
                        onCheckedChange={(value) =>
                          update(admin, { isActive: value })
                        }
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <Badge variant="outline">
                      {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                    </Badge>
                    <Badge variant={admin.is_active ? 'approved' : 'rejected'}>
                      {admin.is_active ? 'Active' : 'Suspended'}
                    </Badge>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex items-start gap-3 border-t border-ink-50/10 px-5 py-4">
        <KeyRound
          className="mt-0.5 size-4 shrink-0 text-ink-500"
          aria-hidden="true"
        />
        <p className="text-[0.8125rem] leading-relaxed text-ink-500">
          New administrators are created by inviting the person in Supabase Auth
          and then running{' '}
          <code className="font-mono text-[0.75rem] break-all text-ink-300">
            select public.promote_to_admin(&apos;them@example.com&apos;);
          </code>{' '}
          There is deliberately no self-service registration, and a Supabase
          user without a row here has no privileges at all.
        </p>
      </div>
    </Panel>
  );
}
