'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

/**
 * Administrator sign-in.
 *
 * Deliberately plain: no "remember me", no social buttons, no hints about
 * which addresses exist. The password is posted once over HTTPS to a route
 * that hands it straight to Supabase Auth; it is never stored, logged or
 * placed in a URL. Session cookies are set HttpOnly by the server, so this
 * component never holds a token.
 */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, next }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; data?: { next: string }; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        setError(
          payload?.error?.message ?? 'Those credentials were not accepted.'
        );
        setPassword('');
        return;
      }

      // Full refresh so the server re-derives the session for the console.
      router.replace(payload.data?.next ?? '/admin');
      router.refresh();
    } catch {
      setError('We could not reach the server. Check your connection.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-7">
      <Field id="email" label="Email address" required>
        {(aria) => (
          <Input
            {...aria}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoFocus
            value={email}
            maxLength={254}
            placeholder="you@example.com"
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
          />
        )}
      </Field>

      <Field id="password" label="Password" required>
        {(aria) => (
          <Input
            {...aria}
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            maxLength={200}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
          />
        )}
      </Field>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xs border border-status-rejected/40 bg-status-rejected/[0.07] px-4 py-3.5"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-status-rejected"
            aria-hidden="true"
          />
          <p className="text-[0.875rem] leading-relaxed text-ink-150">{error}</p>
        </div>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={pending}
        loadingText="Signing in…"
      >
        <LogIn className="size-4" aria-hidden="true" />
        Sign in
      </Button>
    </form>
  );
}
