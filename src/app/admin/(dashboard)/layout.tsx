import { AdminShell } from '@/components/admin/admin-shell';
import { requireAdminPage } from '@/lib/auth';
import { getDashboardStats } from '@/lib/applications';

export const dynamic = 'force-dynamic';

/**
 * Authorisation boundary for the console.
 *
 * `requireAdminPage()` runs on the server before anything renders, and every
 * page below re-derives the session for itself rather than trusting a prop.
 * Middleware also redirects unauthenticated requests away from /admin, but
 * that is a convenience — this is the check that matters, and the RLS policies
 * behind every query are the third.
 */
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminPage();
  const stats = await getDashboardStats();

  return (
    <AdminShell
      identity={{
        email: session.email,
        fullName: session.profile.full_name,
        role: session.profile.role,
      }}
      pendingCount={stats.pending + stats.under_review}
    >
      {children}
    </AdminShell>
  );
}
