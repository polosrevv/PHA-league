'use client';
// Dropdown that switches the ?season= in the URL.
import { usePathname, useRouter } from 'next/navigation';

type Props = { seasons: { number: number }[]; current: number };

export default function SeasonSelect({ seasons, current }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="muted">
      Season{' '}
      <select
        value={current}
        onChange={(e) => router.push(`${pathname}?season=${e.target.value}`)}
      >
        {seasons.map((s) => (
          <option key={s.number} value={s.number}>
            {s.number}
          </option>
        ))}
      </select>
    </label>
  );
}
