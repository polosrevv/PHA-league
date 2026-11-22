import { describe, expect, it } from 'vitest';
import { matchesSearch } from '@/lib/search';

describe('matchesSearch', () => {
  const fields = ['SwiftHooper12', 'Los Angeles Lakers', 'LAL'];

  it('matches any field, ignoring capital letters', () => {
    expect(matchesSearch(fields, 'swift')).toBe(true);
    expect(matchesSearch(fields, 'lakers')).toBe(true);
    expect(matchesSearch(fields, 'lal')).toBe(true);
  });

  it('needs every word to match somewhere', () => {
    expect(matchesSearch(fields, 'hooper lakers')).toBe(true);
    expect(matchesSearch(fields, 'hooper celtics')).toBe(false);
  });

  it('an empty or blank search matches everything', () => {
    expect(matchesSearch(fields, '')).toBe(true);
    expect(matchesSearch(fields, '   ')).toBe(true);
  });
});
