import AccountButton from '@/components/AccountButton';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';

export const dynamic = 'force-dynamic';

// Every page except the start page gets the header and footer.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader account={<AccountButton />} />
      <main className="container">{children}</main>
      <SiteFooter />
    </>
  );
}
