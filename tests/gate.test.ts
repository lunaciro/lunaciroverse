import { describe, it, expect } from 'vitest';
import { makeProblem } from '../src/problem';

function rng(seed: number) {
  // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('grown-ups gate', () => {
  it('always asks basic multiplication with both numbers under 10', () => {
    for (let s = 0; s < 500; s++) {
      const p = makeProblem(rng(s));
      const m = /^(\d) X (\d) = \?$/.exec(p.text);
      expect(m, p.text).not.toBeNull();
      const [a, b] = [Number(m![1]), Number(m![2])];
      expect(a).toBeLessThan(10);
      expect(b).toBeLessThan(10);
      expect(p.answer).toBe(a * b);
      expect(p.answer).toBeGreaterThan(9);
    }
  });
});
