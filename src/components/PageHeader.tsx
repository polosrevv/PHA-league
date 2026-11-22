// The purple title band at the top of every inner page, matching the home page.
// It stretches edge to edge, with the title on the left and any controls (like the season picker) on the right.
import styles from './PageHeader.module.css';

type Props = {
  title: string;
  description?: React.ReactNode; // one short line under the title
  actions?: React.ReactNode;
};

export default function PageHeader({ title, description, actions }: Props) {
  return (
    <div className={styles.band}>
      <div className={styles.inner}>
        <div>
          <h1 className={styles.title}>{title}</h1>
          {description && <p className={styles.description}>{description}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
