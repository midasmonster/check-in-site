'use client';

import * as React from 'react';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';

/**
 * Confirmation gate for destructive or irreversible admin actions.
 *
 * Built on Radix AlertDialog so focus is trapped, Escape cancels, and the
 * cancel action is the default focus target - a stray Enter can never
 * approve, reject or delete an application.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'default',
  loading = false,
  onConfirm,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps['variant'];
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  /** Optional trigger. Omit when controlling `open` yourself. */
  children?: React.ReactNode;
}) {
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {children ? (
        <AlertDialogPrimitive.Trigger asChild>
          {children}
        </AlertDialogPrimitive.Trigger>
      ) : null}

      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay
          className={cn(
            'fixed inset-0 z-50 bg-ink-950/80 backdrop-blur-[2px]',
            'data-[state=open]:animate-fade-in'
          )}
        />
        <AlertDialogPrimitive.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2',
            'rounded-xs border border-ink-50/14 bg-ink-900 p-6',
            'shadow-[0_40px_120px_-24px_rgba(0,0,0,0.95)]',
            'data-[state=open]:animate-scale-in'
          )}
        >
          <AlertDialogPrimitive.Title className="text-lg font-semibold tracking-tight text-bone">
            {title}
          </AlertDialogPrimitive.Title>

          <AlertDialogPrimitive.Description asChild>
            <div className="mt-2 text-sm leading-relaxed text-ink-300">
              {description}
            </div>
          </AlertDialogPrimitive.Description>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogPrimitive.Cancel asChild>
              <Button variant="outline" disabled={loading}>
                {cancelLabel}
              </Button>
            </AlertDialogPrimitive.Cancel>

            <Button
              variant={confirmVariant}
              loading={loading}
              loadingText="Working…"
              onClick={(event) => {
                // Keep the dialog mounted while the request is in flight so the
                // button can show its loading state.
                event.preventDefault();
                void onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
