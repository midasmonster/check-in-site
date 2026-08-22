import Link from 'next/link';
import { FileText } from 'lucide-react';
import { AdminPageBody, AdminPageHeader } from '@/components/admin/admin-shell';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';

export default function ApplicationNotFound() {
  return (
    <>
      <AdminPageHeader
        title="Application not found"
        breadcrumb={[
          { label: 'Dashboard', href: '/admin' },
          { label: 'Applications', href: '/admin/applications' },
        ]}
      />
      <AdminPageBody>
        <div className="rounded-xs border border-ink-50/10 bg-ink-925">
          <EmptyState
            icon={FileText}
            title="That application does not exist"
            description="It may have been deleted. Deletions are recorded in the audit log with the reference and who performed them."
            action={
              <Button asChild>
                <Link href="/admin/applications">Back to all applications</Link>
              </Button>
            }
          />
        </div>
      </AdminPageBody>
    </>
  );
}
