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
