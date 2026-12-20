// Collection rules: every catch is a species she has not found yet; a repeat
// gives pearls instead. Pure logic, unit tested.
import { SPECIES, RARITY_WEIGHT, type Rarity, type Species } from './data';

/** Pearls for catching a fish she already has. */
export const REPEAT_PEARLS: Record<Rarity, number> = {
  common: 3, uncommon: 4, rare: 5, epic: 7, legendary: 10,
};

/**
 * Pick the next catch. Species she has not found are favored, which keeps the
 * last missing fish from turning into a very long wait, but repeats still happen.
 */
export function pickCatch(found: readonly string[], rng: () => number = Math.random): Species {
  const have = new Set(found);
  const weights = SPECIES.map((s) => {
    const w = RARITY_WEIGHT[s.rarity];
    return have.has(s.id) ? w * 0.25 : w * 2 + 1;
  });
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < SPECIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

export const isNewCatch = (id: string, found: readonly string[]): boolean => !found.includes(id);

/** How many of the collectable species are in the book. */
export const foundCount = (found: readonly string[]): number =>
  SPECIES.filter((s) => found.includes(s.id)).length;

export const TOTAL_SPECIES = SPECIES.length;

/** The tank is one screen wide and keeps growing by a screen for every 8 fish and decorations, with no cap. */
export const ITEMS_PER_SCREEN = 8;
export const tankScreens = (items: number): number =>
  1 + Math.floor(Math.max(0, items) / ITEMS_PER_SCREEN);

/** Feeding is limited so it stays a treat: this many feeds, then the fish are full until the next dive. */
export const FEEDS_PER_DIVE = 5;

/** Selling a decoration back returns half its price, rounded up (so a 1-pearl rock still returns 1). */
export const sellValue = (price: number): number => Math.max(1, Math.ceil(price / 2));
