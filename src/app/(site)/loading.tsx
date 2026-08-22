import { Skeleton } from '@/components/ui/skeleton';

/**
 * Route-transition placeholder for the public site. Mirrors the masthead +
 * content rhythm so the page does not jump when the real content arrives.
 */
export default function SiteLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>

      <section className="border-b border-ink-50/10 bg-ink-950 pt-[calc(var(--header-h)+3.5rem)] pb-16 lg:pt-[calc(var(--header-h)+6rem)] lg:pb-24">
        <div className="container-page">
          <Skeleton className="h-2.5 w-48" />
          <Skeleton className="mt-7 h-12 w-full max-w-2xl sm:h-16" />
          <Skeleton className="mt-4 h-12 w-3/4 max-w-xl sm:h-16" />
          <Skeleton className="mt-8 h-4 w-full max-w-lg" />
          <Skeleton className="mt-3 h-4 w-2/3 max-w-md" />
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="container-page grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-56 w-full" />
          ))}
        </div>
      </section>
    </div>
  );
}
