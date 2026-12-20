// Pure round generation + difficulty logic (no Phaser, so it is unit-testable).
import { COLORS } from './data';
import { MAX_LEVEL, kindsFor, type SkillSetup } from './skills';

export type Rng = () => number;
export type Level = 1 | 2 | 3 | 4 | 5;
export type RoundKind =
  | 'findNumber' | 'findLetter' | 'count' | 'add'
  | 'findColor' | 'findShape'
  | 'pattern' | 'patternShape' | 'oddOne'
  | 'compare' | 'nextNumber'
  | 'sub' | 'mul' | 'div' | 'fraction' | 'word' | 'sides';

export interface FindRound {
  kind: 'findNumber' | 'findLetter';
  target: string;
  choices: string[];
}
export interface CountRound {
  kind: 'count';
  target: number;
  bubbles: number;
}
export interface PatternRound {
  kind: 'pattern' | 'patternShape';
  shown: number[]; // color indices (pattern) or shape indices (patternShape)
  answer: number;
  choices: number[];
  tint: number; // color index used to draw the shapes (patternShape only)
}
export interface FindColorRound {
  kind: 'findColor';
  target: number; // color index
  choices: number[];
}
export interface FindShapeRound {
  kind: 'findShape';
  target: number; // shape index
  choices: number[];
  tint: number; // all shapes in the round share this color
}
export interface OddRound {
  kind: 'oddOne';
  items: { shape: number; color: number }[];
  odd: number; // index of the one that is different
}
export interface AddRound {
  kind: 'add';
  a: number;
  b: number;
  answer: number;
  choices: string[];
}
/** Two groups of fish: pop the group with more (or fewer). */
export interface CompareRound {
  kind: 'compare';
  ask: 'more' | 'fewer';
  counts: [number, number]; // fish in the left and right group (never equal)
  answer: 0 | 1; // which group is right
}
/** A run of numbers with one hidden: 1, 2, ?, 4. */
export interface NextNumberRound {
  kind: 'nextNumber';
  seq: number[]; // the whole run
  gap: number; // index hidden
  answer: number;
  choices: number[];
}
/** Take away: a - b. */
export interface SubRound {
  kind: 'sub';
  a: number;
  b: number;
  answer: number;
  choices: number[];
}
/** Times tables: a x b. */
export interface MulRound {
  kind: 'mul';
  a: number;
  b: number;
  answer: number;
  choices: number[];
}
/** Sharing: a / b (always comes out even). */
export interface DivRound {
  kind: 'div';
  a: number;
  b: number;
  answer: number;
  choices: number[];
}
/** One part of a number: half of 8, a third of 9. */
export interface FractionRound {
  kind: 'fraction';
  n: number;
  den: number;
  answer: number;
  choices: number[];
}
/** A word with one letter missing. */
export interface WordRound {
  kind: 'word';
  word: string; // upper case
  gap: number; // index of the hidden letter
  answer: string;
  choices: string[];
}
/** How many corners (or sides) does this shape have? */
export interface SidesRound {
  kind: 'sides';
  shape: number; // index into SHAPES
  ask: 'corners' | 'sides';
  answer: number;
  choices: number[];
}
export type Round = SubRound | MulRound | DivRound | FractionRound | WordRound | SidesRound | CompareRound | NextNumberRound | FindRound | CountRound | PatternRound | AddRound | FindColorRound | FindShapeRound | OddRound;

/** Pacing knobs: a longer dive, but pearls (the big reward) stay at one per PEARL_EVERY puzzles. */
export const PEARL_EVERY = 2;
/** Puzzles per dive that a grown-up can choose (always even, so every pair of puzzles earns a pearl). */
export const DIVE_LENGTHS = [4, 6, 8, 10] as const;
export const DEFAULT_DIVE_LENGTH = 6;
export const cleanDiveLength = (n: unknown): number => (DIVE_LENGTHS as readonly number[]).includes(Number(n)) ? Number(n) : DEFAULT_DIVE_LENGTH;

const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)];
const randInt = (lo: number, hi: number, rng: Rng) => lo + Math.floor(rng() * (hi - lo + 1));

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pattern pools: indices into COLORS / SHAPES. Shapes avoid look-alikes
// (circle, triangle, star, heart; square and diamond are left out for now).
const COLOR_PATTERN_POOL = [0, 1, 2, 3];
const SHAPE_PATTERN_POOL = [0, 2, 3, 4];

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * What each level asks. Levels 1-3 are the original toddler game, unchanged; 4 and 5 are for bigger kids.
 * Each list has one entry per level.
 */
const per = <T>(a: T[]): T[] => a;
const levelCfg = {
  numMax: per([5, 10, 10, 20, 99]),
  letters: per([6, 13, 26, 26, 26]),
  choices: per([3, 4, 5, 5, 5]),
  countMax: per([3, 5, 10, 10, 10]),
  sumMax: per([4, 5, 10, 20, 100]),
  addLo: per([1, 1, 1, 3, 10]),
  motifs: per<string[]>([['AB'], ['AB'], ['AB'], ['AAB', 'ABB', 'ABC'], ['AABB', 'ABC', 'ABBC']]),
  patLen: per([3, 4, 5, 7, 8]),
  patChoices: per([2, 2, 3, 3, 4]),
  colorsN: per([3, 4, 6, 6, 6]),
  shapesN: per([3, 5, 6, 6, 6]),
  oddMode: per<'color' | 'shape' | 'both'>(['color', 'shape', 'both', 'both', 'both']),
  oddItems: per([4, 4, 5, 5, 5]),
  cmpMax: per([5, 7, 10, 10, 10]),
  cmpDiff: per([2, 2, 1, 1, 1]),
  fewer: per([0, 0.4, 0.5, 0.5, 0.5]),
  seqLen: per([3, 4, 5, 5, 5]),
  seqMax: per([5, 10, 10, 20, 99]),
  subMax: per([4, 6, 10, 20, 100]),
  subMin: per([2, 3, 4, 8, 30]),
  fracDens: per<number[]>([[2], [2, 4], [2, 3, 4], [2, 3, 4, 5, 10], [2, 3, 4, 5, 6, 8, 10]]),
  fracMax: per([5, 6, 6, 10, 12]),
  numChoices: per([3, 3, 4, 4, 4]),
};
const at = <T>(list: readonly T[], level: number): T => list[Math.max(1, Math.min(MAX_LEVEL, level)) - 1];

/** Puzzle kinds that only make sense from some level up (a lower level asks the easiest version). */
const MIN_LEVEL: Partial<Record<RoundKind, number>> = { word: 3, sides: 4, div: 2 };

const WORDS3 = 'cat dog sun hat bed pig cup bus box fox hen jam leg map net pen rug top van web zip bat bug cap cot dig fan fig gum hop jet kid lip mud nut pan pot rat sit tub wet cow sad red hot'.split(' ');
const WORDS4 = 'fish frog bird moon star tree cake boat duck ship bear lion milk rain sand wave crab snow book door hand jump king lamp nest play rock swim tail wind corn farm gift hill leaf ring bell drum fork gold home kite mail nose'.split(' ');
const WORDS5 = 'whale shark ocean beach shell water pearl coral happy smile plant cloud mouse horse tiger zebra apple bread candy dance green house light music paper river sheep train'.split(' ');
const WORDS6 = 'turtle bubble forest island anchor spider rabbit garden orange purple dragon pirate sunset'.split(' ');
/** Short everyday words, so a swapped-in letter is never an accidental second right answer. */
const EXTRA = 'ace act add ago aid aim air all and ant any ape arm art ask ate bad bag ban bar bay bee bet bit bow boy bye can car cob cod cry cub cut dad day den did die dim dip dot dry dug ear eat egg end eye far fat fed few fit fix fly for fun gap gas get god got gun guy had has her hid him his hit how hug ice ill ink its jar jaw job joy lap lay led let lid lie log lot low mad man mat may men mix mom mop mug new nod nor not now oak odd off oil old one our out owl own pad pat paw pay pet pie pit pop put raw ray rib rid rip rob rod row rub run sap saw say sea see set sew she shy sip sir six ski sky sly sob son sow soy spy sum tag tan tap tar tax tea ten the tie tin tip toe ton too toy try tug two use vet via wag war was way who why win wit won yes yet you zoo'.split(' ');
const KNOWN_WORDS = new Set([...WORDS3, ...WORDS4, ...WORDS5, ...WORDS6, ...EXTRA]);
const VOWELS = 'AEIOU';
const CONSONANTS = 'BCDFGHJKLMNPQRSTVWXZ'; // no Y: it can play either part

/** Wrong answers for a number puzzle: the neighbours (and any slips named in `extra`) first, then anything close. */
function numChoices(answer: number, count: number, rng: Rng, lo = 0, hi = 1e9, extra: number[] = []): number[] {
  const ok = (v: number) => v !== answer && v >= lo && v <= hi;
  const first = shuffle(Array.from(new Set(extra.filter(ok))), rng);
  const pool = new Set<number>();
  let w = Math.max(3, Math.ceil(answer * 0.25));
  for (let guard = 0; guard < 8; guard++) {
    for (let v = answer - w; v <= answer + w; v++) if (ok(v)) pool.add(v);
    if (pool.size + first.length >= count - 1) break;
    w *= 2;
  }
  const near = [...pool].filter((v) => !first.includes(v)).map((v) => ({ v, k: Math.abs(v - answer) + rng() * 3 })).sort((x, y) => x.k - y.k).map((o) => o.v);
  return shuffle([answer, ...[...first, ...near].slice(0, count - 1)], rng);
}

const nth = (den: number): string => ({ 2: 'half', 3: 'a third', 4: 'a quarter', 5: 'a fifth', 6: 'a sixth', 8: 'an eighth', 10: 'a tenth' } as Record<number, string>)[den] ?? `one ${den}th`;
/** "half of eight", "a third of nine": for reading out and tests. */
export const fractionWords = (den: number): string => nth(den);


/** The puzzles a young child sees when nothing has been set up: the toddler skills at level 1. */
export const TODDLER_SETUP: SkillSetup[] = (['counting', 'addition', 'patterns', 'shapes', 'letters'] as const).map((skill) => ({ skill, level: 1 }));

/**
 * A dive: puzzles drawn from the skills that are switched on, taking turns (in a shuffled order each time round),
 * each skill choosing among the kinds it asks at its level. Never the same puzzle kind twice running when there is a choice.
 */
export function planDive(rng: Rng = Math.random, length = 10, setup: readonly SkillSetup[] = TODDLER_SETUP): RoundKind[] {
  const list = setup.length ? setup : TODDLER_SETUP;
  const plan: RoundKind[] = [];
  let bag: SkillSetup[] = [];
  let lastSkill = '';
  while (plan.length < length) {
    if (!bag.length) {
      bag = shuffle(list.slice(), rng);
      if (bag.length > 1 && bag[0].skill === lastSkill) bag.push(bag.shift() as SkillSetup);
    }
    const turn = bag.shift() as SkillSetup;
    lastSkill = turn.skill;
    const options = kindsFor(turn.skill, turn.level);
    const prev = plan[plan.length - 1];
    const fresh = options.filter((k) => k !== prev && !plan.slice(-3).includes(k));
    const fallback = options.filter((k) => k !== prev);
    plan.push(pick(fresh.length ? fresh : fallback.length ? fallback : options, rng));
  }
  return plan;
}

function cfgFor(level: number) {
  const o = {} as { [K in keyof typeof levelCfg]: (typeof levelCfg)[K][number] };
  for (const k of Object.keys(levelCfg) as (keyof typeof levelCfg)[]) (o as Record<string, unknown>)[k] = at(levelCfg[k] as readonly unknown[], level);
  return o;
}

// eslint-disable-next-line complexity -- TODO: known debt, refactor
export function makeRound(kind: RoundKind, askedLevel: number, rng: Rng = Math.random): Round {
  const level = Math.max(askedLevel, MIN_LEVEL[kind] ?? 1);
  const cfg = cfgFor(level);
  switch (kind) {
    case 'findNumber': {
      const pool = Array.from({ length: cfg.numMax }, (_, i) => String(i + 1));
      const target = pick(pool, rng);
      const others = shuffle(pool.filter((p) => p !== target), rng).slice(0, cfg.choices - 1);
      return { kind, target, choices: shuffle([target, ...others], rng) };
    }
    case 'findLetter': {
      const pool = LETTERS.slice(0, cfg.letters).split('');
      const target = pick(pool, rng);
      const others = shuffle(pool.filter((p) => p !== target), rng).slice(0, cfg.choices - 1);
      return { kind, target, choices: shuffle([target, ...others], rng) };
    }
    case 'count': {
      const target = randInt(1, cfg.countMax, rng);
      return { kind, target, bubbles: Math.min(target + 3, 13) };
    }
    case 'pattern':
    case 'patternShape': {
      // Kept deliberately easy: a two-item repeat (A B A B ...), very distinct
      // items, and only 2-3 choices. AAB / ABB / ABC motifs are still supported
      // by the generator; add them back to `motifs` in levelCfg when she's ready.
      const motif = pick(cfg.motifs, rng);
      const kinds = Array.from(new Set(motif.split('')));
      const pool = kind === 'patternShape' ? SHAPE_PATTERN_POOL : COLOR_PATTERN_POOL;
      const used = shuffle(pool, rng).slice(0, kinds.length);
      const map: Record<string, number> = {};
      kinds.forEach((k, i) => (map[k] = used[i]));
      const m = motif.length;
      const len = cfg.patLen;
      const full = Array.from({ length: len + 1 }, (_, i) => map[motif[i % m]]);
      const shown = full.slice(0, len);
      const answer = full[len];
      // distractors: the other items from the pattern first, then anything else
      const others = used.filter((c) => c !== answer);
      const rest = shuffle(pool.filter((c) => !used.includes(c)), rng);
      const choices = [answer, ...others, ...rest].slice(0, cfg.patChoices);
      return {
        kind,
        shown,
        answer,
        choices: shuffle(choices, rng),
        tint: kind === 'patternShape' ? randInt(0, 3, rng) : 0,
      };
    }
    case 'findColor': {
      const pool = Array.from({ length: cfg.colorsN }, (_, i) => i);
      const target = pick(pool, rng);
      const others = shuffle(pool.filter((p) => p !== target), rng).slice(0, cfg.choices - 1);
      return { kind, target, choices: shuffle([target, ...others], rng) };
    }
    case 'findShape': {
      const pool = Array.from({ length: cfg.shapesN }, (_, i) => i);
      const target = pick(pool, rng);
      const others = shuffle(pool.filter((p) => p !== target), rng).slice(0, cfg.choices - 1);
      return { kind, target, choices: shuffle([target, ...others], rng), tint: randInt(0, 3, rng) };
    }
    case 'oddOne': {
      const shape = randInt(0, cfg.shapesN - 1, rng);
      const color = randInt(0, cfg.colorsN - 1, rng);
      const mode = cfg.oddMode === 'both' ? pick(['color', 'shape'], rng) : cfg.oddMode;
      let oddShape = shape;
      let oddColor = color;
      if (mode === 'color') {
        oddColor = pick(Array.from({ length: cfg.colorsN }, (_, i) => i).filter((c) => c !== color), rng);
      } else {
        oddShape = pick(Array.from({ length: cfg.shapesN }, (_, i) => i).filter((c) => c !== shape), rng);
      }
      const odd = randInt(0, cfg.oddItems - 1, rng);
      const items = Array.from({ length: cfg.oddItems }, (_, i) =>
        i === odd ? { shape: oddShape, color: oddColor } : { shape, color });
      return { kind, items, odd };
    }
    case 'compare': {
      let a: number, b: number;
      do {
        a = randInt(1, cfg.cmpMax, rng);
        b = randInt(1, cfg.cmpMax, rng);
      } while (Math.abs(a - b) < cfg.cmpDiff);
      const ask = rng() < cfg.fewer ? 'fewer' : 'more';
      const leftWins = ask === 'more' ? a > b : a < b;
      return { kind, ask, counts: [a, b], answer: leftWins ? 0 : 1 };
    }
    case 'nextNumber': {
      // levels 1-2 count up; from level 3 sometimes down. The gap is the last number at first, then anywhere but the very first.
      // Levels 4-5 skip count (by 2, then 2 / 5 / 10).
      const len = cfg.seqLen;
      const down = level >= 3 && rng() < 0.4;
      const step = level < 4 ? 1 : level === 4 ? 2 : pick([2, 5, 10], rng);
      const span = (len - 1) * step;
      const lo = down ? 1 + span : 1;
      const hi = down ? cfg.seqMax : cfg.seqMax - span;
      const start = randInt(lo, Math.max(lo, hi), rng);
      const seq = Array.from({ length: len }, (_, i) => (down ? start - i * step : start + i * step));
      const gap = level === 1 ? len - 1 : level === 2 ? (rng() < 0.5 ? len - 1 : randInt(1, len - 2, rng)) : randInt(1, len - 1, rng);
      const answer = seq[gap];
      if (step === 1) {
        const pool = Array.from({ length: cfg.seqMax }, (_, i) => i + 1).filter((n) => n !== answer);
        const others = shuffle(pool, rng).slice(0, cfg.choices - 1);
        return { kind, seq, gap, answer, choices: shuffle([answer, ...others], rng) };
      }
      // skip counting: wrong answers are one step off, or the ordinary next number
      const choices = numChoices(answer, cfg.choices, rng, 1, cfg.seqMax + step, [answer + step, answer - step, answer + 1, answer - 1]);
      return { kind, seq, gap, answer, choices };
    }
    case 'add': {
      if (level >= 4) {
        const lo = cfg.addLo;
        const a = randInt(lo, cfg.sumMax - lo, rng);
        const b = randInt(lo, cfg.sumMax - a, rng);
        const answer = a + b;
        const slips = level === 5 ? [answer + 10, answer - 10, answer + 1, answer - 1] : [answer + 1, answer - 1, answer + 2, answer - 2];
        return { kind, a, b, answer, choices: numChoices(answer, 4, rng, 2, cfg.sumMax + 12, slips).map(String) };
      }
      let a: number, b: number;
      do {
        a = randInt(1, cfg.sumMax - 1, rng);
        b = randInt(1, cfg.sumMax - 1, rng);
      } while (a + b > cfg.sumMax);
      const answer = a + b;
      const pool: number[] = [];
      for (let n = 1; n <= Math.max(cfg.sumMax, 3) + 1; n++) if (n !== answer) pool.push(n);
      const others = shuffle(pool, rng).slice(0, cfg.choices - 1);
      return {
        kind,
        a,
        b,
        answer,
        choices: shuffle([String(answer), ...others.map(String)], rng),
      };
    }
    case 'sub': {
      const a = randInt(cfg.subMin, cfg.subMax, rng);
      const b = randInt(1, a - 1, rng);
      const answer = a - b;
      const slips = level >= 5 ? [answer + 10, answer - 10, answer + 1, answer - 1] : [answer + 1, answer - 1, a + b <= cfg.subMax ? a + b : answer + 2];
      return { kind, a, b, answer, choices: numChoices(answer, cfg.numChoices, rng, 0, cfg.subMax, slips) };
    }
    case 'mul': {
      const ranges: [number[], number[]][] = [
        [[1, 2], [1, 5]], [[2, 5, 10], [1, 5]], [[2, 3, 4, 5], [2, 3, 4, 5]], [[2, 3, 4, 5, 6, 7, 8, 9, 10], [2, 3, 4, 5, 6, 7, 8, 9, 10]],
        [[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
      ];
      const [as, bs] = ranges[level - 1];
      let a: number, b: number;
      do { a = pick(as, rng); b = pick(bs, rng); } while (a === 1 && b === 1);
      const answer = a * b;
      return { kind, a, b, answer, choices: numChoices(answer, cfg.numChoices, rng, 1, 200, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b]) };
    }
    case 'div': {
      const dens: number[][] = [[2], [2], [2, 3, 4, 5], [2, 3, 4, 5, 6, 7, 8, 9, 10], [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
      const qmax = [5, 5, 5, 10, 12][level - 1];
      const b = pick(dens[level - 1], rng);
      const answer = randInt(level >= 4 ? 2 : 1, qmax, rng);
      return { kind, a: b * answer, b, answer, choices: numChoices(answer, cfg.numChoices, rng, 1, 30, [answer + 1, answer - 1, b]) };
    }
    case 'fraction': {
      const den = pick(cfg.fracDens, rng);
      const answer = randInt(1, cfg.fracMax, rng);
      const n = den * answer;
      return { kind, n, den, answer, choices: numChoices(answer, cfg.numChoices, rng, 1, 40, [answer + 1, answer - 1, n - answer]) };
    }
    case 'word': {
      const list = level === 3 ? WORDS3 : level === 4 ? WORDS4 : [...WORDS5, ...WORDS6];
      for (let tries = 0; tries < 60; tries++) {
        const word = pick(list, rng).toUpperCase();
        // vowel missing: wrong answers are consonants; a later consonant missing (from level 4): wrong answers are vowels
        const vowelIdx = word.split('').map((c, i) => (VOWELS.includes(c) ? i : -1)).filter((i) => i >= 0);
        const consIdx = word.split('').map((c, i) => (i > 0 && !VOWELS.includes(c) && c !== 'Y' ? i : -1)).filter((i) => i >= 0);
        const useVowel = level === 3 || !consIdx.length || rng() < 0.5;
        const idxs = useVowel ? vowelIdx : consIdx;
        if (!idxs.length) continue;
        const gap = pick(idxs, rng);
        const answer = word[gap];
        const pool = (useVowel ? CONSONANTS : VOWELS).split('').filter((l) => !KNOWN_WORDS.has((word.slice(0, gap) + l + word.slice(gap + 1)).toLowerCase()));
        const want = level === 3 ? 4 : 5;
        if (pool.length < want - 1) continue;
        return { kind, word, gap, answer, choices: shuffle([answer, ...shuffle(pool, rng).slice(0, want - 1)], rng) };
      }
      throw new Error('no word found');
    }
    case 'sides': {
      const shapes: [number, number][] = [[2, 3], [1, 4], [5, 4]]; // triangle, square, diamond (and circle for corners, below)
      const ask = level >= 5 && rng() < 0.5 ? 'sides' : 'corners';
      const pool = ask === 'corners' ? [[0, 0], ...shapes] : shapes;
      const [shape, answer] = pick(pool, rng);
      const choices = shuffle(Array.from(new Set([answer, 0, 3, 4, 5, 6, 8].filter((v) => ask === 'corners' || v > 0))), rng);
      const rest = choices.filter((v) => v !== answer).slice(0, 4);
      return { kind, shape, ask, answer, choices: shuffle([answer, ...rest], rng) };
    }
  }
}

/** A short fingerprint of a round, to avoid showing the same puzzle again and again. */
export function roundSig(r: Round): string {
  switch (r.kind) {
    case 'findNumber': case 'findLetter': return `${r.kind}:${r.target}`;
    case 'count': return `count:${r.target}`;
    case 'add': return `add:${Math.min(r.a, r.b)}+${Math.max(r.a, r.b)}`;
    case 'compare': return `compare:${r.ask}:${Math.min(...r.counts)}-${Math.max(...r.counts)}`;
    case 'nextNumber': return `next:${r.seq.join(',')}:${r.gap}`;
    case 'findColor': case 'findShape': return `${r.kind}:${r.target}`;
    case 'pattern': case 'patternShape': return `${r.kind}:${r.shown.join('')}:${r.answer}`;
    case 'sub': return `sub:${r.a}-${r.b}`;
    case 'mul': return `mul:${Math.min(r.a, r.b)}x${Math.max(r.a, r.b)}`;
    case 'div': return `div:${r.a}/${r.b}`;
    case 'fraction': return `fraction:${r.den}:${r.n}`;
    case 'word': return `word:${r.word}:${r.gap}`;
    case 'sides': return `sides:${r.shape}:${r.ask}`;
    case 'oddOne': return `odd:${r.items[0].shape}${r.items[0].color}:${r.items[r.odd].shape}${r.items[r.odd].color}`;
  }
}

/** Like makeRound, but re-draws (a few times) if it is one of the last two puzzles of this kind she saw. */
export function makeFreshRound(kind: RoundKind, level: number, recent: readonly string[], rng: Rng = Math.random): Round {
  const sameKind = recent.filter((s) => s.startsWith(`${kindTag(kind)}:`)).slice(-2);
  let r = makeRound(kind, level, rng);
  for (let i = 0; i < 20 && sameKind.includes(roundSig(r)); i++) r = makeRound(kind, level, rng);
  return r;
}
const kindTag = (k: RoundKind): string => (k === 'nextNumber' ? 'next' : k === 'oddOne' ? 'odd' : k);

/**
 * Respond within a dive: after the first half, a flawless run nudges the second half up a level,
 * and a rough run (about a miss per puzzle or worse) eases it down. Not saved; the whole dive still
 * feeds adaptLevel.
 */
export function midDiveShift(firstHalfMisses: number[]): -1 | 0 | 1 {
  const total = firstHalfMisses.reduce((a, b) => a + b, 0);
  return total === 0 ? 1 : total >= Math.max(3, firstHalfMisses.length) ? -1 : 0;
}

export function shiftLevel(level: number, by: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, level + by));
}

export const colorCount = COLORS.length;
