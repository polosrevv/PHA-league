import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import { getNews } from '@/data/repo';
import { fmtDate } from '@/lib/format';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'News' };

export default async function NewsPage() {
  const news = await getNews();
  return (
    <>
      <PageHeader title="News" description="Announcements from the league, newest first." />
      {news.length === 0 && <p className="empty card">No news yet.</p>}
      <div className={styles.list}>
        {news.map((item) => (
          <article key={item.id} id={item.id} className={styles.post}>
            <time dateTime={item.date} className={styles.date}>
              {fmtDate(item.date)}
            </time>
            <h2 className={styles.title}>{item.title}</h2>
            {/* Plain text: blank lines start a new paragraph. */}
            {item.body.split(/\n\s*\n/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
