import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { requireAdmin } from '@/lib/auth/current';
import styles from './admin.module.css';

export const metadata: Metadata = { title: 'Admin' };

// Every admin page checks that the visitor is an admin before showing anything.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <PageHeader title="Admin" description={`Signed in as ${admin.displayName} (@${admin.username}).`} />
      <nav className={styles.subnav} aria-label="Admin sections">
        <Link href="/admin">Games</Link>
        <Link href="/admin/schedule">Schedule</Link>
        <Link href="/admin/season">Season and playoffs</Link>
        <Link href="/admin/rosters">Rosters</Link>
        <Link href="/admin/owners">Owners &amp; admins</Link>
        <Link href="/admin/draft">Draft</Link>
        <Link href="/admin/totw">Team of the Week</Link>
        <Link href="/admin/news">News</Link>
        <Link href="/admin/awards">Awards</Link>
      </nav>
      {children}
    </>
  );
}
