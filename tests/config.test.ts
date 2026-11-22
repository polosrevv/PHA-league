import { describe, expect, it } from 'vitest';
import { LEAGUES, isLeagueId } from '@/config/league';

describe('league config', () => {
  it('accepts the two league ids', () => {
    expect(isLeagueId('na')).toBe(true);
    expect(isLeagueId('eu')).toBe(true);
  });

  it('rejects anything else, including uppercase', () => {
    expect(isLeagueId('xx')).toBe(false);
    expect(isLeagueId('NA')).toBe(false);
  });

  it('lists NA then EU', () => {
    expect(LEAGUES.map((l) => l.id)).toEqual(['na', 'eu']);
  });
});
