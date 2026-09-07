import { SiteHeader } from '@/components/site/site-header';
import { SiteFooter } from '@/components/site/site-footer';
import { getPublicSettings } from '@/lib/settings';

/**
 * Public shell. Everything under this layout is reachable without any form of
 * authentication - that is a product requirement, not an oversight.
 */
export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getPublicSettings();

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader announcement={settings.siteAnnouncement} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
