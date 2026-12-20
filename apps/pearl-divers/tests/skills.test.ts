import { describe, it, expect } from 'vitest';
import {
  AGE_GROUPS, ALL_KINDS, CLEAN_TO_RISE, MAX_LEVEL, PRESETS, SKILL_IDS, adaptSkill, cleanSkills, enabledSkills, kindsFor, migrateOldLevel,
  nudgeLevel, presetSkills, setupOf, skillOf, toggleSkill,
} from '../src/skills';
import { COLORS, SHAPES, numWord } from '../src/data';
import { fractionWords, makeRound, planDive, type Level } from '../src/rounds';

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const LEVELS: Level[] = [1, 2, 3, 4, 5];

describe('age presets', () => {
  it('3+ is the toddler game: grown-up maths stays off', () => {
    const s = presetSkills('3+');
    expect(enabledSkills(s).sort()).toEqual(['addition', 'counting', 'letters', 'patterns', 'shapes']);
    for (const id of ['subtraction', 'multiplication', 'division'] as const) expect(s[id].on).toBe(false);
    SKILL_IDS.forEach((id) => expect(s[id].level).toBe(1));
  });
  it('older groups switch more on and start higher', () => {
    const on = AGE_GROUPS.map((a) => enabledSkills(presetSkills(a)).length);
    expect(on).toEqual([...on].sort((x, y) => x - y));
    expect(presetSkills('7+').multiplication.on).toBe(true);
    expect(presetSkills('5+').multiplication.on).toBe(false); // opt in
    for (const a of AGE_GROUPS) SKILL_IDS.forEach((id) => {
      expect(presetSkills(a)[id].level).toBeGreaterThanOrEqual(1);
      expect(presetSkills(a)[id].level).toBeLessThanOrEqual(MAX_LEVEL);
      expect(presetSkills(a)[id].on).toBe(PRESETS[a][id] > 0);
    });
  });
});

describe('skill settings', () => {
  it('the last skill left on cannot be switched off', () => {
    const s = presetSkills('3+');
    for (const id of enabledSkills(s).slice(1)) expect(toggleSkill(s, id)).toBe(true);
    const last = enabledSkills(s)[0];
    expect(toggleSkill(s, last)).toBe(false);
    expect(s[last].on).toBe(true);
  });
  it('nudging stays within 1..5 and clears the streak', () => {
    const s = presetSkills('3+');
    expect(nudgeLevel(s, 'counting', -1)).toBe(false);
    s.counting.streak = 2;
    expect(nudgeLevel(s, 'counting', 1)).toBe(true);
    expect(s.counting.level).toBe(2);
    expect(s.counting.streak).toBe(0);
    for (let i = 0; i < 10; i++) nudgeLevel(s, 'counting', 1);
    expect(s.counting.level).toBe(MAX_LEVEL);
  });
  it('heals bad saved data into complete, valid skills', () => {
    const s = cleanSkills({ counting: { on: true, level: 99, streak: -3 }, addition: 'x', letters: { on: false, level: 0 } });
    expect(s.counting.level).toBe(MAX_LEVEL);
    expect(s.counting.streak).toBe(0);
    expect(s.addition).toEqual(presetSkills('3+').addition);
    expect(s.letters.level).toBe(1);
    expect(SKILL_IDS.every((id) => id in s)).toBe(true);
    const none = cleanSkills(Object.fromEntries(SKILL_IDS.map((id) => [id, { on: false, level: 1 }])));
    expect(enabledSkills(none).length).toBeGreaterThan(0);
    expect(enabledSkills(cleanSkills(undefined)).length).toBe(5);
  });
  it('old saves keep their level on the toddler skills, with the new skills off', () => {
    const lvl2 = migrateOldLevel(2, 'auto');
    expect(lvl2.skills.addition.level).toBe(2);
    expect(lvl2.skills.multiplication.on).toBe(false);
    expect(lvl2.age).toBe('custom');
    expect(migrateOldLevel(1, 'auto').age).toBe('3+');
    expect(migrateOldLevel(3, 'easier').skills.counting.level).toBe(2); // the old easier/harder nudge folds in
    expect(migrateOldLevel(3, 'harder').skills.counting.level).toBe(3);
    expect(migrateOldLevel(undefined, undefined).skills.counting.level).toBe(1);
  });
});

describe('per-skill adapting', () => {
  const base = { on: true, level: 1, streak: 0, struggle: 0 };
  it('rises after three clean puzzles in a row, across dives', () => {
    let s = adaptSkill(base, [0]);
    s = adaptSkill(s, [0]);
    expect(s.level).toBe(1);
    s = adaptSkill(s, [0]);
    expect(s.level).toBe(2);
    expect(s.streak).toBe(0);
    expect(CLEAN_TO_RISE).toBe(3);
  });
  it('a slip does not break progress or cost a level; two rough puzzles in a row do', () => {
    let s = adaptSkill({ ...base, level: 3 }, [0, 0, 1]);
    expect(s.level).toBe(3);
    expect(s.streak).toBe(2);
    s = adaptSkill(s, [3]);
    expect(s.level).toBe(3);
    expect(s.streak).toBe(0);
    s = adaptSkill(s, [2]);
    expect(s.level).toBe(2);
  });
  it('never leaves 1..5 and keeps its on/off', () => {
    expect(adaptSkill({ ...base, level: MAX_LEVEL }, [0, 0, 0, 0]).level).toBe(MAX_LEVEL);
    expect(adaptSkill(base, [4, 4, 4, 4]).level).toBe(1);
    expect(adaptSkill({ ...base, on: false }, [0]).on).toBe(false);
  });
});

describe('planning a dive from skills', () => {
  it('only asks the skills that are on', () => {
    const s = presetSkills('7+');
    toggleSkill(s, 'multiplication');
    toggleSkill(s, 'division');
    toggleSkill(s, 'letters');
    for (let seed = 0; seed < 200; seed++) {
      for (const k of planDive(rng(seed), 10, setupOf(s))) {
        expect(['multiplication', 'division', 'letters']).not.toContain(skillOf(k));
      }
    }
  });
  it('a single skill gives a whole dive of just that skill', () => {
    const s = presetSkills('7+');
    for (const id of SKILL_IDS) if (id !== 'multiplication') toggleSkill(s, id);
    const plan = planDive(rng(1), 8, setupOf(s));
    expect(plan).toEqual(Array(8).fill('mul'));
  });
  it('every skill gets a turn before any skill gets a second one', () => {
    const s = presetSkills('9+');
    for (let seed = 0; seed < 100; seed++) {
      const plan = planDive(rng(seed), 8, setupOf(s));
      expect(new Set(plan.slice(0, 7).map(skillOf)).size).toBe(7); // 7 skills are on at 9+ (shapes included)
    }
  });
  it('only plans kinds that skill asks at its level, and every kind is reachable', () => {
    const seen = new Set<string>();
    for (const level of LEVELS) for (let seed = 0; seed < 60; seed++) {
      const setup = SKILL_IDS.map((skill) => ({ skill, level }));
      for (const k of planDive(rng(seed), 10, setup)) {
        expect(kindsFor(skillOf(k), level)).toContain(k);
        seen.add(k);
      }
    }
    expect([...seen].sort()).toEqual([...ALL_KINDS].sort());
  });
});

describe('every puzzle kind at every level', () => {
  const numAnswer = (r: ReturnType<typeof makeRound>): number | null =>
    r.kind === 'add' || r.kind === 'sub' || r.kind === 'mul' || r.kind === 'div' || r.kind === 'fraction' || r.kind === 'sides' ? r.answer : null;

  it('builds a valid round, with the right answer among distinct choices', () => {
    for (const kind of ALL_KINDS) for (const level of LEVELS) for (let s = 0; s < 300; s++) {
      const r = makeRound(kind, level, rng(s * 7 + level));
      expect(r.kind).toBe(kind);
      const ans = numAnswer(r);
      if (ans !== null && 'choices' in r) {
        const nums = (r.choices as (number | string)[]).map(Number);
        expect(nums).toContain(ans);
        expect(new Set(nums).size).toBe(nums.length);
        nums.forEach((n) => expect(Number.isFinite(n)).toBe(true));
      }
    }
  });

  it('subtraction: a - b with a positive answer, within the level', () => {
    const max = [4, 6, 10, 20, 100];
    for (const level of LEVELS) for (let s = 0; s < 400; s++) {
      const r = makeRound('sub', level, rng(s));
      if (r.kind !== 'sub') throw new Error('kind');
      expect(r.a - r.b).toBe(r.answer);
      expect(r.answer).toBeGreaterThanOrEqual(1);
      expect(r.b).toBeGreaterThanOrEqual(1);
      expect(r.a).toBeLessThanOrEqual(max[level - 1]);
      expect(r.choices.length).toBe(level <= 2 ? 3 : 4);
      r.choices.forEach((c) => { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(max[level - 1]); });
    }
  });

  it('bigger sums at levels 4 and 5 add up and stay in range', () => {
    for (const level of [4, 5] as Level[]) for (let s = 0; s < 400; s++) {
      const r = makeRound('add', level, rng(s));
      if (r.kind !== 'add') throw new Error('kind');
      expect(r.a + r.b).toBe(r.answer);
      expect(r.answer).toBeLessThanOrEqual(level === 4 ? 20 : 100);
      expect(Math.min(r.a, r.b)).toBeGreaterThanOrEqual(level === 4 ? 3 : 10);
    }
  });

  it('multiplication: a x b, from the right tables', () => {
    const maxF = [5, 10, 5, 10, 12];
    for (const level of LEVELS) for (let s = 0; s < 400; s++) {
      const r = makeRound('mul', level, rng(s));
      if (r.kind !== 'mul') throw new Error('kind');
      expect(r.a * r.b).toBe(r.answer);
      expect(Math.max(r.a, r.b)).toBeLessThanOrEqual(maxF[level - 1]);
      if (level === 1) expect(Math.min(r.a, r.b)).toBeLessThanOrEqual(2);
      if (level === 2) expect([2, 5, 10]).toContain(r.a);
      if (level === 3) { expect(r.a).toBeLessThanOrEqual(5); expect(r.b).toBeLessThanOrEqual(5); }
      expect(r.choices.every((c) => c > 0)).toBe(true);
    }
  });

  it('division always comes out even, and never asks 0 or a remainder', () => {
    for (const level of LEVELS) for (let s = 0; s < 400; s++) {
      const r = makeRound('div', level, rng(s));
      if (r.kind !== 'div') throw new Error('kind');
      expect(r.a % r.b).toBe(0);
      expect(r.a / r.b).toBe(r.answer);
      expect(r.answer).toBeGreaterThanOrEqual(1);
      expect(r.b).toBeGreaterThanOrEqual(2);
      if (level <= 2) expect(r.b).toBe(2);
      if (level === 3) expect(r.b).toBeLessThanOrEqual(5);
    }
  });

  it('fractions: a whole number answer, and halves only at level 1', () => {
    for (const level of LEVELS) for (let s = 0; s < 400; s++) {
      const r = makeRound('fraction', level, rng(s));
      if (r.kind !== 'fraction') throw new Error('kind');
      expect(r.n % r.den).toBe(0);
      expect(r.n / r.den).toBe(r.answer);
      if (level === 1) { expect(r.den).toBe(2); expect(r.n).toBeLessThanOrEqual(10); }
      expect(fractionWords(r.den).length).toBeGreaterThan(3);
    }
  });

  it('words: the missing letter completes a real word and no wrong choice does', () => {
    const len = { 3: [3], 4: [4], 5: [5, 6] } as Record<number, number[]>;
    const seen = new Set<string>();
    for (const level of [3, 4, 5] as Level[]) for (let s = 0; s < 500; s++) {
      const r = makeRound('word', level, rng(s));
      if (r.kind !== 'word') throw new Error('kind');
      expect(len[level]).toContain(r.word.length);
      expect(r.word[r.gap]).toBe(r.answer);
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(r.choices.length);
      expect(r.choices.length).toBe(level === 3 ? 4 : 5);
      const vowel = 'AEIOU'.includes(r.answer);
      r.choices.filter((c) => c !== r.answer).forEach((c) => expect('AEIOU'.includes(c)).toBe(!vowel)); // wrong choices are the other kind of letter
      if (!vowel) expect(r.gap).toBeGreaterThan(0);
      if (level === 3) expect(vowel).toBe(true);
      seen.add(r.word);
    }
    expect(seen.size).toBeGreaterThan(40);
  });

  it('sides: counts corners and sides of a shape that has them', () => {
    const expected: Record<string, number> = { circle: 0, triangle: 3, square: 4, diamond: 4 };
    for (const level of [4, 5] as Level[]) for (let s = 0; s < 400; s++) {
      const r = makeRound('sides', level, rng(s));
      if (r.kind !== 'sides') throw new Error('kind');
      expect(expected[SHAPES[r.shape]]).toBe(r.answer);
      if (r.ask === 'sides') expect(r.answer).toBeGreaterThan(0);
      if (level === 4) expect(r.ask).toBe('corners');
    }
  });

  it('skip counting at levels 4 and 5 keeps to its step and its range', () => {
    for (const level of [4, 5] as Level[]) for (let s = 0; s < 500; s++) {
      const r = makeRound('nextNumber', level, rng(s));
      if (r.kind !== 'nextNumber') throw new Error('kind');
      const step = Math.abs(r.seq[1] - r.seq[0]);
      expect(level === 4 ? [2] : [2, 5, 10]).toContain(step);
      r.seq.forEach((v, i) => { if (i) expect(Math.abs(v - r.seq[i - 1])).toBe(step); });
      r.seq.forEach((v) => { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(level === 4 ? 20 : 99); });
      expect(r.seq[r.gap]).toBe(r.answer);
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(r.choices.length);
    }
  });

  it('harder patterns and finds: longer rows, more choices, still one right answer', () => {
    for (const level of [4, 5] as Level[]) for (const kind of ['pattern', 'patternShape'] as const) for (let s = 0; s < 400; s++) {
      const r = makeRound(kind, level, rng(s));
      if (r.kind !== kind) throw new Error('kind');
      expect(r.shown.length).toBe(level === 4 ? 7 : 8);
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(r.choices.length);
      expect(r.choices.length).toBe(level === 4 ? 3 : 4);
    }
    for (let s = 0; s < 300; s++) {
      const n = makeRound('findNumber', 5, rng(s));
      if (n.kind !== 'findNumber') throw new Error('kind');
      n.choices.forEach((c) => expect(+c).toBeLessThanOrEqual(99));
      const c = makeRound('findColor', 4, rng(s));
      if (c.kind !== 'findColor') throw new Error('kind');
      c.choices.forEach((v) => expect(v).toBeLessThan(COLORS.length));
    }
  });

  it('the voice can say any number the game shows', () => {
    expect(numWord(7)).toBe('seven');
    expect(numWord(13)).toBe('thirteen');
    expect(numWord(40)).toBe('forty');
    expect(numWord(42)).toBe('forty two');
    expect(numWord(99)).toBe('ninety nine');
    expect(numWord(100)).toBe('one hundred');
    expect(numWord(144)).toBe('one hundred forty four');
  });
});
