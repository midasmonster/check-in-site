'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/**
 * Hide or publish a synced post on the public grid.
 *
 * Hiding is non-destructive - the record stays, so a later sync will not
 * resurrect it and the decision survives.
 */
export function PostVisibilityToggle({
  postId,
  hidden,
}: {
  postId: string;
  hidden: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function toggle() {
    setPending(true);

    try {
      const response = await fetch(`/api/admin/instagram/posts/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hidden: !hidden }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        toast.error('Could not change visibility', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      toast.success(hidden ? 'Post is now public' : 'Post hidden from the site');
      router.refresh();
    } catch {
      toast.error('Could not reach the server');
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant="subtle"
      size="sm"
      loading={pending}
      onClick={toggle}
      aria-label={hidden ? 'Show this post on the public site' : 'Hide this post from the public site'}
    >
      {hidden ? (
        <>
          <Eye className="size-3.5" aria-hidden="true" />
          Show
        </>
      ) : (
        <>
          <EyeOff className="size-3.5" aria-hidden="true" />
          Hide
        </>
      )}
    </Button>
  );
}
