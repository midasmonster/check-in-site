'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CircleCheck, Clock, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import type { ApplicationStatus } from '@/types/database';

/**
 * Reviewer actions for one application.
 *
 * Every state change and the delete are behind an explicit confirmation, and
 * deletion additionally requires typing the reference - so no single misclick
 * can approve, reject or destroy an application. Cancel is the default focus
 * target in each dialog.
 *
 * Nothing here decides authority: each request is authorised server-side and
 * the SQL function verifies the actor again before it writes.
 */
export function ReviewActions({
  applicationId,
  reference,
  applicantName,
  status,
  currentReason,
  reasonVisible,
  reasonVisibleDefault,
}: {
  applicationId: string;
  reference: string;
  applicantName: string;
  status: ApplicationStatus;
  currentReason: string | null;
  reasonVisible: boolean;
  reasonVisibleDefault: boolean;
}) {
  const router = useRouter();

  const [pending, setPending] = React.useState<ApplicationStatus | 'delete' | null>(
    null
  );
  const [confirming, setConfirming] = React.useState<ApplicationStatus | null>(
    null
  );
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  const [reason, setReason] = React.useState(currentReason ?? '');
  const [shareReason, setShareReason] = React.useState(
    currentReason ? reasonVisible : reasonVisibleDefault
  );
  const [reasonError, setReasonError] = React.useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = React.useState('');

  async function changeStatus(
    next: ApplicationStatus,
    options?: { reason?: string; reasonVisible?: boolean }
  ): Promise<void> {
    setPending(next);

    try {
      const response = await fetch(`/api/admin/applications/${applicationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: next,
          reason: options?.reason,
          reasonVisibleToApplicant: options?.reasonVisible ?? false,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        toast.error('Could not save that change', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      const labels: Record<ApplicationStatus, string> = {
        pending: 'reset to Pending Review',
        under_review: 'marked Under Review',
        approved: 'approved',
        rejected: 'rejected',
      };

      toast.success(`Application ${labels[next]}`, {
        description: `${reference} — ${applicantName}`,
      });

      setConfirming(null);
      setRejectOpen(false);
      router.refresh();
    } catch {
      toast.error('Could not reach the server', {
        description: 'Check your connection and try again.',
      });
    } finally {
      setPending(null);
    }
  }

  async function handleDelete() {
    if (deleteConfirmation.trim().toUpperCase() !== reference) {
      return;
    }

    setPending('delete');

    try {
      const response = await fetch(`/api/admin/applications/${applicationId}`, {
        method: 'DELETE',
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.ok) {
        toast.error('Could not delete that application', {
          description: payload?.error?.message ?? 'Please try again.',
        });
        return;
      }

      toast.success('Application deleted', {
        description: `${reference} was permanently removed. The deletion is recorded in the audit log.`,
      });

      setDeleteOpen(false);
      router.replace('/admin/applications');
      router.refresh();
    } catch {
      toast.error('Could not reach the server');
    } finally {
      setPending(null);
    }
  }

  const busy = pending !== null;

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          variant="subtle"
          size="lg"
          disabled={busy || status === 'under_review'}
          loading={pending === 'under_review'}
          onClick={() => setConfirming('under_review')}
          className="justify-start"
        >
          <Clock className="size-4" aria-hidden="true" />
          Set Under Review
        </Button>

        <Button
          variant="subtle"
          size="lg"
          disabled={busy || status === 'pending'}
          loading={pending === 'pending'}
          onClick={() => setConfirming('pending')}
          className="justify-start"
        >
          <Undo2 className="size-4" aria-hidden="true" />
          Reset to Pending
        </Button>

        <Button
          size="lg"
          disabled={busy}
          loading={pending === 'approved'}
          onClick={() => setConfirming('approved')}
          className="justify-start"
        >
          <CircleCheck className="size-4" aria-hidden="true" />
          {status === 'approved' ? 'Approved' : 'Approve'}
        </Button>

        <Button
          variant="destructive"
          size="lg"
          disabled={busy}
          loading={pending === 'rejected'}
          onClick={() => {
            setReason(currentReason ?? '');
            setShareReason(currentReason ? reasonVisible : reasonVisibleDefault);
            setReasonError(null);
            setRejectOpen(true);
          }}
          className="justify-start"
        >
          <Ban className="size-4" aria-hidden="true" />
          {status === 'rejected' ? 'Edit rejection' : 'Reject'}
        </Button>
      </div>

      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => {
          setDeleteConfirmation('');
          setDeleteOpen(true);
        }}
        className="w-full justify-start text-ink-400 hover:text-status-rejected"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete application permanently
      </Button>

      {/* Approve / under review / reset confirmations ------------------ */}
      <ConfirmDialog
        open={confirming === 'approved'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Approve this application?"
        description={
          <>
            <strong className="text-bone">{applicantName}</strong> ({reference})
            will be marked as approved. The applicant will see{' '}
            <strong className="text-bone">Approved</strong> the next time they
            check their status.
          </>
        }
        confirmLabel="Approve application"
        loading={pending === 'approved'}
        onConfirm={() => changeStatus('approved')}
      />

      <ConfirmDialog
        open={confirming === 'under_review'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Mark as under review?"
        description={
          <>
            {reference} will move from its current status to{' '}
            <strong className="text-bone">Under Review</strong>. This is visible
            to the applicant.
          </>
        }
        confirmLabel="Set under review"
        loading={pending === 'under_review'}
        onConfirm={() => changeStatus('under_review')}
      />

      <ConfirmDialog
        open={confirming === 'pending'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Reset to pending review?"
        description={
          <>
            {reference} will go back to{' '}
            <strong className="text-bone">Pending Review</strong>. Any rejection
            reason currently stored will be cleared. The previous status is kept
            in the history.
          </>
        }
        confirmLabel="Reset to pending"
        loading={pending === 'pending'}
        onConfirm={() => changeStatus('pending')}
      />

      {/* Reject, with optional reason ---------------------------------- */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject this application?</DialogTitle>
            <DialogDescription>
              {applicantName} ({reference}) will be marked as rejected. You can
              record a reason for the team, and choose whether the applicant
              sees it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <Field
              id="rejection-reason"
              label="Reason"
              hint="Optional for internal records. Required if you share it with the applicant."
              error={reasonError ?? undefined}
              required={false}
            >
              {(aria) => (
                <Textarea
                  {...aria}
                  value={reason}
                  rows={4}
                  maxLength={1000}
                  placeholder="e.g. Not enough aviation activity on the linked account yet — happy to reconsider in a few months."
                  invalid={Boolean(reasonError)}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError(null);
                  }}
                />
              )}
            </Field>

            <div className="flex items-start gap-3 rounded-xs border border-ink-50/12 bg-ink-950/40 p-4">
              <Checkbox
                id="share-reason"
                checked={shareReason}
                onCheckedChange={(checked) => setShareReason(checked === true)}
                className="mt-0.5"
              />
              <label
                htmlFor="share-reason"
                className="cursor-pointer text-[0.875rem] leading-relaxed text-ink-200 select-none"
              >
                Show this reason to the applicant on the status page.
                <span className="mt-1 block text-[0.8125rem] text-ink-500">
                  Leave off to keep it internal. Internal notes are never shown
                  either way.
                </span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectOpen(false)}
              disabled={pending === 'rejected'}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending === 'rejected'}
              loadingText="Rejecting…"
              onClick={() => {
                const trimmed = reason.trim();
                if (shareReason && trimmed.length === 0) {
                  setReasonError(
                    'Add a reason before making it visible to the applicant.'
                  );
                  return;
                }
                void changeStatus('rejected', {
                  reason: trimmed || undefined,
                  reasonVisible: shareReason,
                });
              }}
            >
              Reject application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete, gated on typing the reference ------------------------- */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this application permanently?</DialogTitle>
            <DialogDescription>
              This removes {applicantName}&rsquo;s application, its internal
              notes and its status history. It cannot be undone. A record of the
              deletion — who, when, and the reference — stays in the audit log.
            </DialogDescription>
          </DialogHeader>

          <Field
            id="delete-confirmation"
            label={`Type ${reference} to confirm`}
            required
          >
            {(aria) => (
              <Input
                {...aria}
                value={deleteConfirmation}
                autoComplete="off"
                spellCheck={false}
                placeholder={reference}
                className="font-mono tracking-[0.08em] uppercase"
                onChange={(event) => setDeleteConfirmation(event.target.value)}
              />
            )}
          </Field>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={pending === 'delete'}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteConfirmation.trim().toUpperCase() !== reference}
              loading={pending === 'delete'}
              loadingText="Deleting…"
              onClick={handleDelete}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
