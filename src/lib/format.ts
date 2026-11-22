// How numbers look on the page. Missing values always show as a dash.
const DASH = '—';

export function fmtPct(v: number | null): string {
  return v === null ? DASH : v.toFixed(1);
}

export function fmtAvg(v: number): string {
  return v.toFixed(1);
}

// Win percentage like ".667" (and "1.000" for an unbeaten team).
export function fmtWinPct(v: number | null): string {
  if (v === null) return DASH;
  const text = v.toFixed(3);
  return v < 1 ? text.slice(1) : text;
}

export function fmtRecord(w: number, l: number): string {
  return `${w}-${l}`;
}

export function fmtPlusMinus(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}

// A place in the standings: 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th ... 21st.
export function fmtOrdinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

// "2026-11-20" -> "November 20, 2026". Read at noon UTC so no time zone shifts the day.
export function fmtDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
