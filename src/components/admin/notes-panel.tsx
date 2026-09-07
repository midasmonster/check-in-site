'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Plus, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { Panel, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { formatDateTime } from '@/lib/utils';
import type { ApplicationNoteRow } from '@/types/database';

/**
 * Internal reviewer notes.
 *
 * These are staff-only records. Nothing in the applicant-facing status lookup
 * touches this table, and RLS denies it to every role except an active
 * administrator - the warning below is a reminder of intent, not the control.
 */
export function NotesPanel({
  applicationId,
  notes,
}: {
  applicationId: string;
  notes: ApplicationNoteRow[];
}) {
  const router = useRouter();
  const [body, setBody] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const trimmed = body.trim();
    if (trimmed.length === 0) {
      setError('Write something before saving the note.');
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/admin/applications/${applicationId}/notes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: trimmed }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.error?.message ?? 'That note could not be saved.');
        return;
      }

      setBody('');
      toast.success('Note added');
      router.refresh();
    } catch {
      setError('We could not reach the server. Try again in a moment.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Internal notes</PanelTitle>
        <span className="font-mono text-[0.625rem] tracking-[0.14em] text-ink-500 uppercase">
          Never shown to applicants
        </span>
      </PanelHeader>

      <form onSubmit={handleSubmit} className="border-b border-ink-50/10 p-5">
        <Field
          id="note-body"
          label="Add a note"
          error={error ?? undefined}
          required={false}
          adornment={body.length > 0 ? `${body.length} / 4000` : undefined}
        >
          {(aria) => (
            <Textarea
              {...aria}
              value={body}
              rows={3}
              maxLength={4000}
              placeholder="Context for whoever picks this up next…"
              invalid={Boolean(error)}
              onChange={(event) => {
                setBody(event.target.value);
                setError(null);
              }}
            />
          )}
        </Field>

        <div className="mt-4 flex justify-end">
          <Button
            type="submit"
            size="sm"
            loading={pending}
            loadingText="Saving…"
            disabled={body.trim().length === 0}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Save note
          </Button>
        </div>
      </form>

      {notes.length === 0 ? (
        <EmptyState
          compact
          icon={StickyNote}
          title="No notes yet"
          description="Anything you write here stays between administrators."
        />
      ) : (
        <ul className="divide-y divide-ink-50/8">
          {notes.map((note) => (
            <li key={note.id} className="px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="font-mono text-[0.6875rem] text-ink-300">
                  {note.author_email ?? 'Removed administrator'}
                </span>
                <time
                  dateTime={note.created_at}
                  className="font-mono text-[0.625rem] tracking-[0.12em] text-ink-500 uppercase"
                >
                  {formatDateTime(note.created_at)}
                </time>
              </div>
              <p className="mt-2.5 text-[0.875rem] leading-relaxed whitespace-pre-line text-ink-150">
                {note.body}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
