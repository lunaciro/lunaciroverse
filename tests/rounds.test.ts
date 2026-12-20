import { describe, it, expect } from 'vitest';
import { makeRound, makeFreshRound, roundSig, midDiveShift, planDive, cleanDiveLength, DIVE_LENGTHS, type Level } from '../src/rounds';
import { skillOf } from '../src/skills';

// seeded rng so failures are reproducible
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const levels: Level[] = [1, 2, 3];
function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('round generation', () => {
  it('plans a ten-round dive that visits every toddler skill, never the same puzzle twice running', () => {
    for (let s = 0; s < 300; s++) {
      const plan = planDive(rng(s), 10);
      expect(plan.length).toBe(10);
      for (const half of [plan.slice(0, 5), plan.slice(5)]) {
        expect(new Set(half.map(skillOf)).size).toBe(5); // counting, adding, patterns, shapes and letters each once
      }
      for (let i = 1; i < plan.length; i++) expect(plan[i]).not.toBe(plan[i - 1]);
    }
  });

  it('find color / find shape: target among distinct in-range choices', () => {
    for (const level of levels) for (let s = 0; s < 300; s++) {
      const c = makeRound('findColor', level, rng(s));
      if (c.kind !== 'findColor') throw new Error('kind');
      expect(c.choices).toContain(c.target);
      expect(new Set(c.choices).size).toBe(c.choices.length);
      const maxC = level === 1 ? 3 : level === 2 ? 4 : 6;
      c.choices.forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(maxC); });
      expect(c.choices.length).toBe(level === 1 ? 3 : level === 2 ? 4 : 5);

      const h = makeRound('findShape', level, rng(s + 7));
      if (h.kind !== 'findShape') throw new Error('kind');
      expect(h.choices).toContain(h.target);
      expect(new Set(h.choices).size).toBe(h.choices.length);
      const maxS = level === 1 ? 3 : level === 2 ? 5 : 6;
      h.choices.forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(maxS); });
      expect(h.choices.length).toBe(level === 1 ? 3 : level === 2 ? 4 : 5);
    }
  });

  it('odd one out: exactly one item differs, in the way the level allows', () => {
    for (const level of levels) for (let s = 0; s < 500; s++) {
      const r = makeRound('oddOne', level, rng(s));
      if (r.kind !== 'oddOne') throw new Error('kind');
      const base = r.items[(r.odd + 1) % r.items.length];
      const differs = r.items.map((it) => it.shape !== base.shape || it.color !== base.color);
      expect(differs.filter(Boolean).length).toBe(1);
      expect(differs[r.odd]).toBe(true);
      const odd = r.items[r.odd];
      if (level === 1) expect(odd.shape).toBe(base.shape); // color only
      if (level === 2) expect(odd.color).toBe(base.color); // shape only
      // never both at once
      expect(odd.shape !== base.shape && odd.color !== base.color).toBe(false);
      expect(r.items.length).toBe(level === 3 ? 5 : 4);
    }
  });

  it('find rounds: target is among distinct choices, in range', () => {
    for (const level of levels) for (let s = 0; s < 300; s++) {
      const n = makeRound('findNumber', level, rng(s));
      if (n.kind !== 'findNumber') throw new Error('kind');
      expect(n.choices).toContain(n.target);
      expect(new Set(n.choices).size).toBe(n.choices.length);
      const max = level === 1 ? 5 : 10;
      n.choices.forEach((c) => { expect(+c).toBeGreaterThanOrEqual(1); expect(+c).toBeLessThanOrEqual(max); });
      const l = makeRound('findLetter', level, rng(s + 999));
      if (l.kind !== 'findLetter') throw new Error('kind');
      expect(l.choices).toContain(l.target);
      expect(new Set(l.choices).size).toBe(l.choices.length);
      expect(l.choices.length).toBe(level === 1 ? 3 : level === 2 ? 4 : 5);
    }
  });

  it('count rounds: enough bubbles to pop, within level range', () => {
    for (const level of levels) for (let s = 0; s < 300; s++) {
      const r = makeRound('count', level, rng(s));
      if (r.kind !== 'count') throw new Error('kind');
      const max = level === 1 ? 3 : level === 2 ? 5 : 10;
      expect(r.target).toBeGreaterThanOrEqual(1);
      expect(r.target).toBeLessThanOrEqual(max);
      expect(r.bubbles).toBeGreaterThan(r.target - 1);
      expect(r.bubbles).toBeLessThanOrEqual(13);
    }
  });

  it('add rounds: answer is a+b, within level sum, choices unique and contain answer', () => {
    for (const level of levels) for (let s = 0; s < 500; s++) {
      const r = makeRound('add', level, rng(s));
      if (r.kind !== 'add') throw new Error('kind');
      const maxSum = level === 1 ? 4 : level === 2 ? 5 : 10;
      expect(r.a).toBeGreaterThanOrEqual(1);
      expect(r.b).toBeGreaterThanOrEqual(1);
      expect(r.answer).toBe(r.a + r.b);
      expect(r.answer).toBeLessThanOrEqual(maxSum);
      expect(r.choices).toContain(String(r.answer));
      expect(new Set(r.choices).size).toBe(r.choices.length);
    }
  });

  it('pattern rounds (colors and shapes): answer continues the motif, one correct choice, fits the card', () => {
    for (const level of levels) for (const kind of ['pattern', 'patternShape'] as const) for (let s = 0; s < 500; s++) {
      const r = makeRound(kind, level, rng(s));
      if (r.kind !== kind) throw new Error('kind');
      expect(r.shown.length).toBe(level === 1 ? 3 : level === 2 ? 4 : 5);
      expect(r.choices).toContain(r.answer);
      expect(r.choices.length).toBe(level === 3 ? 3 : 2);
      // simple two-item repeat only: exactly two distinct items, alternating
      expect(new Set([...r.shown, r.answer]).size).toBe(2);
      [...r.shown, r.answer].forEach((c, i, a) => { if (i > 0) expect(c).not.toBe(a[i - 1]); });
      // with two choices, the wrong one is the other item in the pattern
      if (r.choices.length === 2) expect(r.choices).toContain(r.shown[0] === r.answer ? r.shown[1] : r.shown[0]);
      // shape patterns use clearly different shapes (no square/diamond)
      if (kind === 'patternShape') [...r.shown, r.answer, ...r.choices].forEach((c) => expect([0, 2, 3, 4]).toContain(c));
      expect(new Set(r.choices).size).toBe(r.choices.length);
      // some motif of length 2 or 3 must explain shown+answer
      const full = [...r.shown, r.answer];
      const fits = [2, 3].some((m) => full.every((c, i) => c === full[i % m]) &&
        new Set(full.slice(0, m)).size > 1);
      expect(fits).toBe(true);
    }
  });
});

describe('compare and next-number rounds', () => {
  it('compare: counts differ enough, in range, with the right side marked', () => {
    for (const level of levels) for (let s = 0; s < 400; s++) {
      const r = makeRound('compare', level, rng(s));
      if (r.kind !== 'compare') throw new Error('kind');
      const [a, b] = r.counts;
      const max = level === 1 ? 5 : level === 2 ? 7 : 10;
      for (const n of [a, b]) { expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(max); }
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(level === 3 ? 1 : 2);
      const rightCount = r.ask === 'more' ? Math.max(a, b) : Math.min(a, b);
      expect(r.counts[r.answer]).toBe(rightCount);
      if (level === 1) expect(r.ask).toBe('more');
    }
  });

  it('nextNumber: the hidden number completes a run, answer is among distinct choices', () => {
    for (const level of levels) for (let s = 0; s < 400; s++) {
      const r = makeRound('nextNumber', level, rng(s));
      if (r.kind !== 'nextNumber') throw new Error('kind');
      expect(r.seq.length).toBe(level === 1 ? 3 : level === 2 ? 4 : 5);
      expect(r.seq[r.gap]).toBe(r.answer);
      const step = r.seq[1] - r.seq[0];
      expect(Math.abs(step)).toBe(1);
      if (level < 3) expect(step).toBe(1);
      r.seq.forEach((v, i) => { if (i > 0) expect(v - r.seq[i - 1]).toBe(step); });
      r.seq.forEach((v) => { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(level === 1 ? 5 : 10); });
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(r.choices.length);
      expect(r.gap).toBeGreaterThanOrEqual(level === 1 ? 2 : 1);
      if (level === 1) expect(r.gap).toBe(2);
    }
  });
});

describe('variety and in-dive adjusting', () => {
  it('does not repeat a recent puzzle when there is another to show', () => {
    const recent: string[] = [];
    const stream = mulberry(7);
    let repeats = 0;
    for (let i = 0; i < 300; i++) {
      const r = makeFreshRound('add', 1, recent, stream);
      const sig = roundSig(r);
      if (recent.slice(-2).includes(sig)) repeats++;
      recent.push(sig);
    }
    expect(repeats).toBe(0);
  });
  it('has more than three different sums at level 1', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 300; s++) seen.add(roundSig(makeRound('add', 1, rng(s))));
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });
  it('shifts the second half up after a flawless first half and down after a rough one', () => {
    expect(midDiveShift([0, 0, 0, 0, 0])).toBe(1);
    expect(midDiveShift([1, 0, 0, 0, 0])).toBe(0);
    expect(midDiveShift([2, 1, 1, 1, 0])).toBe(-1);
  });
});

describe('dive length', () => {
  it('plans exactly the chosen number of puzzles, never the same one twice running', () => {
    for (const n of [4, 6, 8, 10]) for (let s = 0; s < 200; s++) {
      const plan = planDive(rng(s), n);
      expect(plan.length).toBe(n);
      for (let i = 1; i < plan.length; i++) expect(plan[i]).not.toBe(plan[i - 1]);
    }
  });
  it('only accepts supported lengths, falling back to the default', () => {
    expect(cleanDiveLength(8)).toBe(8);
    expect(cleanDiveLength('4')).toBe(4);
    expect(cleanDiveLength(7)).toBe(6);
    expect(cleanDiveLength(undefined)).toBe(6);
    expect(DIVE_LENGTHS.every((n) => n % 2 === 0)).toBe(true);
  });
  it('mid-dive shift scales to a short first half', () => {
    expect(midDiveShift([0, 0])).toBe(1);
    expect(midDiveShift([1, 0])).toBe(0);
    expect(midDiveShift([2, 2, 2])).toBe(-1);
  });
});
