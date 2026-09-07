'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';

type SyncResponse = {
  ok: boolean;
  data?: {
    ok: boolean;
    fetched: number;
    created: number;
    updated: number;
    cached: number;
    error: { kind: string; message: string; remedy: string } | null;
  };
  error?: { message?: string };
};

/**
 * "Sync Instagram Now".
 *
 * The endpoint behind it requires an admin session and is rate limited to four
 * runs per fifteen minutes, so this button cannot be used to hammer Meta's API
 * even by someone who is legitimately signed in.
 */
export function SyncButton({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleSync() {
    setPending(true);

    try {
      const response = await fetch('/api/admin/instagram/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });

      const payload = (await response.json().catch(() => null)) as SyncResponse | null;

      if (response.status === 429) {
        toast.warning('Sync is rate limited', {
          description:
            'Manual syncs are capped at four every fifteen minutes. The scheduled sync still runs normally.',
        });
        return;
      }

      if (!response.ok || !payload?.ok || !payload.data) {
        toast.error('Sync could not start', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      const result = payload.data;

      if (!result.ok && result.error) {
        toast.error('Sync failed', { description: result.error.remedy });
        router.refresh();
        return;
      }

      const parts = [
        `${result.created} new`,
        `${result.updated} updated`,
        ...(result.cached > 0 ? [`${result.cached} images cached`] : []),
      ];

      toast.success('Instagram sync complete', {
        description: `${result.fetched} posts checked — ${parts.join(', ')}.`,
      });

      router.refresh();
    } catch {
      toast.error('Could not reach the server');
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      loading={pending}
      loadingText="Syncing…"
      onClick={handleSync}
    >
      <RefreshCw className="size-4" aria-hidden="true" />
      Sync Instagram Now
    </Button>
  );
}
