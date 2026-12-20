// Random sea events: rare, and never more than one per dive. Pure logic, so it is easy to test.
export type EventKind = 'shark' | 'kraken' | 'boat' | 'surprise';
export const EVENT_KINDS: EventKind[] = ['shark', 'kraken', 'boat', 'surprise'];
/** Chance that a dive has an event at all (so most dives have none). */
export const EVENT_CHANCE = 0.25;
/** Calm mode keeps the big sea creatures away. */
export const SCARY: EventKind[] = ['shark', 'kraken'];

export interface EventPlan {
  at: number; // plays in the breather after this many puzzles
  kind: EventKind;
}

/**
 * Decide this dive's event (or none). `interludes` are the breather positions available
 * (the halfway one and the very first and last are left out so the dive keeps its rhythm).
 */
export function planEvent(
  calm: boolean,
  last: EventKind | null,
  rand: () => number = Math.random,
  interludes: number[] = [2, 3, 4, 6, 7, 8],
): EventPlan | null {
  if (rand() >= EVENT_CHANCE) return null;
  let pool = EVENT_KINDS.filter((k) => !(calm && SCARY.includes(k)));
  const fresh = pool.filter((k) => k !== last);
  if (fresh.length) pool = fresh;
  return { at: interludes[Math.floor(rand() * interludes.length)], kind: pool[Math.floor(rand() * pool.length)] };
}
