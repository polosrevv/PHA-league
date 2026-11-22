// Simple search: every word typed must appear in at least one of the fields (capitals ignored).
export function matchesSearch(fields: string[], query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = fields.join(' ').toLowerCase();
  return words.every((word) => haystack.includes(word));
}
