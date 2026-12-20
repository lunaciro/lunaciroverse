import { describe, expect, it } from 'vitest';
import { SPECIES } from '../src/data';
import { REPEAT_PEARLS, foundCount, isNewCatch, pickCatch, tankScreens, sellValue, FEEDS_PER_DIVE, TOTAL_SPECIES } from '../src/collection';

function lcg(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

describe('collection', () => {
  it('only ever picks collectable species, never legacy ones', () => {
    const rng = lcg(1);
    for (let i = 0; i < 500; i++) {
      const sp = pickCatch([], rng);
      expect(SPECIES.some((s) => s.id === sp.id)).toBe(true);
      expect(sp.legacy).toBeFalsy();
    }
  });

  it('favors species she has not found', () => {
    const rng = lcg(7);
    const found = SPECIES.map((s) => s.id).filter((id) => id !== 'whaleshark');
    let hits = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (pickCatch(found, rng).id === 'whaleshark') hits++;
    // the one missing legendary should show up far more often than its base share (~0.2% with 70 species)
    expect(hits / n).toBeGreaterThan(0.012);
  });

  it('still hands out repeats once most fish are found', () => {
    const rng = lcg(3);
    const found = SPECIES.map((s) => s.id);
    const ids = new Set<string>();
    for (let i = 0; i < 500; i++) ids.add(pickCatch(found, rng).id);
    expect(ids.size).toBeGreaterThan(10);
  });

  it('counts new vs repeat catches and book progress', () => {
    expect(isNewCatch('clownfish', ['bluetang'])).toBe(true);
    expect(isNewCatch('clownfish', ['clownfish'])).toBe(false);
    expect(foundCount(['clownfish', 'blue', 'red'])).toBe(1); // legacy fish do not count
    expect(TOTAL_SPECIES).toBe(70);
  });

  it('pays more pearls for rarer repeats', () => {
    expect(REPEAT_PEARLS.common).toBeLessThan(REPEAT_PEARLS.rare);
    expect(REPEAT_PEARLS.rare).toBeLessThan(REPEAT_PEARLS.legendary);
  });

  it('grows the tank one screen per eight things, up to four', () => {
    expect(tankScreens(0)).toBe(1);
    expect(tankScreens(7)).toBe(1);
    expect(tankScreens(8)).toBe(2);
    expect(tankScreens(16)).toBe(3);
    expect(tankScreens(24)).toBe(4);
    expect(tankScreens(56)).toBe(8);
    expect(tankScreens(110)).toBe(14);
  });
});

describe('feeding and selling back', () => {
  it('allows five feeds per dive', () => {
    expect(FEEDS_PER_DIVE).toBe(5);
  });
  it('returns half the price, rounded up, never less than one pearl', () => {
    expect(sellValue(1)).toBe(1);
    expect(sellValue(3)).toBe(2);
    expect(sellValue(10)).toBe(5);
  });
});
