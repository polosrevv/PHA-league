import Link from 'next/link';
import { getNews } from '@/data/repo';
import { deleteNewsAction } from '../actions';
import styles from '../admin.module.css';
import NewsForm from './NewsForm';

export default async function AdminNews() {
  const news = await getNews();
  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <h3>Write a post</h3>
        <NewsForm />
      </section>

      <h2 style={{ marginBottom: 0 }}>Posts</h2>
      <ul className={styles.games}>
        {news.map((item) => (
          <li key={item.id}>
            <span className={styles.matchup}>
              <Link href={`/news#${item.id}`}>{item.title}</Link>
            </span>
            <span className={styles.status}>{item.date}</span>
            <form action={deleteNewsAction}>
              <input type="hidden" name="newsId" value={item.id} />
              <button type="submit" className={styles.danger}>
                Delete
              </button>
            </form>
          </li>
        ))}
        {news.length === 0 && <li className="muted">No posts yet.</li>}
      </ul>
    </div>
  );
}
