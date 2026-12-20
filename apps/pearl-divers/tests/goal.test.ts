import { describe, expect, it } from 'vitest';
import { goalInfo, goalKey, shouldNudge } from '../src/goal';

const none = { paints: ['yellow'], outfits: [] as string[] };

describe('saving goal', () => {
  it('finds decor, paint and outfit goals and ignores junk', () => {
    expect(goalInfo(goalKey('decor', 'coral'), none)?.price).toBe(5);
    expect(goalInfo(goalKey('outfit', 'crown'), none)?.price).toBe(8);
    expect(goalInfo(goalKey('paint', 'red'), none)?.price).toBe(3);
    expect(goalInfo('', none)).toBeNull();
    expect(goalInfo('decor:nope', none)).toBeNull();
  });
  it('drops a paint or outfit goal once she owns it', () => {
    expect(goalInfo(goalKey('paint', 'red'), { paints: ['red'], outfits: [] })).toBeNull();
    expect(goalInfo(goalKey('outfit', 'crown'), { paints: [], outfits: ['crown'] })).toBeNull();
  });
  it('nudges only when a different purchase would leave her short of the goal', () => {
    const crown = goalInfo(goalKey('outfit', 'crown'), none); // 8 pearls
    expect(shouldNudge(crown, goalKey('decor', 'rock'), 1, 5)).toBe(true); // 5 -> 4, still short
    expect(shouldNudge(crown, goalKey('decor', 'rock'), 1, 12)).toBe(false); // 12 -> 11, goal still affordable
    expect(shouldNudge(crown, goalKey('outfit', 'crown'), 8, 8)).toBe(false); // buying the goal itself
    expect(shouldNudge(crown, goalKey('decor', 'rock'), 3, 2)).toBe(false); // cannot afford it anyway
    expect(shouldNudge(null, goalKey('decor', 'rock'), 1, 5)).toBe(false);
  });
});
