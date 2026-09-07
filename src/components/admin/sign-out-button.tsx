'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';

/**
 * Sign out.
 *
 * The session cookies are HttpOnly, so the browser cannot clear them itself -
 * the server route revokes the session and expires the cookies, then we do a
 * full refresh so no cached admin render survives.
 */
export function SignOutButton({
  variant = 'ghost',
  size = 'sm',
  className,
  label = 'Sign out',
}: {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function handleSignOut() {
    setPending(true);
    try {
      const response = await fetch('/api/admin/session', { method: 'DELETE' });
      if (!response.ok) throw new Error('sign out failed');

      router.replace('/admin/login');
      router.refresh();
    } catch {
      toast.error('Could not sign out', {
        description: 'Please try again, or close the browser to end the session.',
      });
      setPending(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      loading={pending}
      loadingText="Signing out…"
      onClick={handleSignOut}
    >
      <LogOut className="size-4" aria-hidden="true" />
      {label}
    </Button>
  );
}
