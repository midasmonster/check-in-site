'use client';

import { Toaster as SonnerToaster } from 'sonner';

/**
 * Toast surface. Deliberately monochrome: a hairline panel with a mono label,
 * matching the rest of the system rather than the default rounded/coloured UI.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      duration={5000}
      gap={10}
      offset={20}
      visibleToasts={4}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'group flex w-full items-start gap-3 rounded-xs border border-ink-50/14 bg-ink-900 px-4 py-3.5 text-sm shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur-sm',
          title: 'font-medium text-bone leading-snug',
          description: 'mt-1 text-[0.8125rem] leading-relaxed text-ink-300',
          actionButton:
            'ml-auto rounded-xs bg-bone px-2.5 py-1 text-xs font-medium text-ink-950',
          cancelButton:
            'ml-auto rounded-xs border border-ink-50/20 px-2.5 py-1 text-xs text-ink-200',
          closeButton:
            'border border-ink-50/20 bg-ink-800 text-ink-200 hover:text-bone',
          icon: 'mt-0.5 shrink-0',
          success: '[&_[data-icon]]:text-status-approved',
          error: '[&_[data-icon]]:text-status-rejected',
          warning: '[&_[data-icon]]:text-status-review',
          info: '[&_[data-icon]]:text-ink-300',
        },
      }}
    />
  );
}
