import { describe, it, expect } from 'vitest';
import { planEvent, EVENT_CHANCE, SCARY } from '../src/eventplan';

function rng(seed: number) {
  // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('random events', () => {
  it('are rare: most dives have none', () => {
    let n = 0;
    const N = 4000;
    for (let s = 0; s < N; s++) if (planEvent(false, null, rng(s))) n++;
    expect(n / N).toBeGreaterThan(EVENT_CHANCE - 0.05);
    expect(n / N).toBeLessThan(EVENT_CHANCE + 0.05);
  });
  it('calm mode never plans a shark or kraken', () => {
    for (let s = 0; s < 3000; s++) {
      const p = planEvent(true, null, rng(s));
      if (p) expect(SCARY).not.toContain(p.kind);
    }
  });
  it('avoids repeating the last event and the halfway breather', () => {
    for (let s = 0; s < 3000; s++) {
      const p = planEvent(false, 'shark', rng(s));
      if (p) {
        expect(p.kind).not.toBe('shark');
        expect(p.at).not.toBe(5);
      }
    }
  });
});
