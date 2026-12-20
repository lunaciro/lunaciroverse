// Puzzle skills: which kinds of puzzles a child sees, and how hard each one is.
// Pure data and logic (no Phaser), so it is unit-testable.
import type { RoundKind } from './rounds';

export type SkillId =
  | 'counting' | 'addition' | 'subtraction' | 'multiplication' | 'division'
  | 'patterns' | 'shapes' | 'letters';

export const SKILL_IDS: SkillId[] = [
  'counting', 'addition', 'subtraction', 'multiplication', 'division', 'patterns', 'shapes', 'letters',
];

export const MAX_LEVEL = 5;

export const SKILL_LABEL: Record<SkillId, string> = {
  counting: 'COUNTING',
  addition: 'ADD',
  subtraction: 'SUBTRACT',
  multiplication: 'MULTIPLY',
  division: 'DIVIDE',
  patterns: 'PATTERNS',
  shapes: 'SHAPES',
  letters: 'LETTERS',
};

/** What each level of each skill asks for, in words a grown-up can read at a glance. */
export const LEVEL_BLURB: Record<SkillId, [string, string, string, string, string]> = {
  counting: ['COUNT TO 3, NUMBERS TO 5', 'COUNT TO 5, NUMBERS TO 10', 'COUNT TO 10, MORE OR FEWER', 'NUMBERS TO 20, SKIP BY 2S', 'NUMBERS TO 99, SKIP BY 2 5 10'],
  addition: ['SUMS UP TO 4', 'SUMS UP TO 5', 'SUMS UP TO 10', 'SUMS UP TO 20', 'BIG SUMS UP TO 100'],
  subtraction: ['TAKE AWAY WITHIN 4', 'TAKE AWAY WITHIN 6', 'TAKE AWAY WITHIN 10', 'TAKE AWAY WITHIN 20', 'TAKE AWAY WITHIN 100'],
  multiplication: ['TIMES 1 AND 2', 'TIMES 2, 5 AND 10', 'TABLES UP TO 5 X 5', 'TABLES UP TO 10 X 10', 'TABLES UP TO 12 X 12'],
  division: ['HALVES OF SMALL NUMBERS', 'SHARE BY 2, HALVES, QUARTERS', 'SHARE BY 2 TO 5, THIRDS', 'DIVIDE TO 100, FRACTIONS', 'DIVIDE TO 144, FRACTIONS'],
  patterns: ['A B A B PATTERNS', 'LONGER A B PATTERNS', 'ODD ONE OUT, LONGER ROWS', 'A A B, A B C PATTERNS', 'LONG A B C PATTERNS'],
  shapes: ['3 COLORS, 3 SHAPES', '4 COLORS, 5 SHAPES', 'ALL COLORS AND SHAPES', 'ALL SHAPES, COUNT CORNERS', 'CORNERS AND SIDES'],
  letters: ['THE FIRST 6 LETTERS', 'THE FIRST 13 LETTERS', 'ALL LETTERS, 3 LETTER WORDS', 'FILL IN 4 LETTER WORDS', 'FILL IN 5 AND 6 LETTER WORDS'],
};

/** Which puzzle kinds a skill can ask at a level (never empty). */
export function kindsFor(skill: SkillId, level: number): RoundKind[] {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)));
  switch (skill) {
    case 'counting':
      return L <= 3 ? ['findNumber', 'count', 'compare', 'nextNumber'] : ['findNumber', 'compare', 'nextNumber'];
    case 'addition': return ['add'];
    case 'subtraction': return ['sub'];
    case 'multiplication': return ['mul'];
    case 'division': return L === 1 ? ['fraction'] : ['div', 'fraction'];
    case 'patterns': return ['pattern', 'patternShape', 'oddOne'];
    case 'shapes': return L <= 3 ? ['findColor', 'findShape'] : L === 4 ? ['findColor', 'findShape', 'sides'] : ['findShape', 'sides'];
    case 'letters': return L <= 2 ? ['findLetter'] : L === 3 ? ['findLetter', 'word'] : ['word'];
  }
}

const KIND_SKILL: Record<RoundKind, SkillId> = {
  findNumber: 'counting', count: 'counting', compare: 'counting', nextNumber: 'counting',
  add: 'addition', sub: 'subtraction', mul: 'multiplication', div: 'division', fraction: 'division',
  pattern: 'patterns', patternShape: 'patterns', oddOne: 'patterns',
  findColor: 'shapes', findShape: 'shapes', sides: 'shapes',
  findLetter: 'letters', word: 'letters',
};
export const skillOf = (kind: RoundKind): SkillId => KIND_SKILL[kind];
export const ALL_KINDS = Object.keys(KIND_SKILL) as RoundKind[];

export interface SkillState {
  on: boolean;
  level: number; // 1..MAX_LEVEL; the auto-adjusting level moves this, and so can a grown-up
  streak: number; // clean puzzles in a row
  struggle: number; // rough puzzles in a row
}
export type Skills = Record<SkillId, SkillState>;

/** Age groups are starting points: they set every skill at once. 'custom' means a grown-up changed something by hand. */
export const AGE_GROUPS = ['3+', '5+', '7+', '9+'] as const;
export type Age = (typeof AGE_GROUPS)[number];
export type AgeSetting = Age | 'custom';
export const DEFAULT_AGE: Age = '3+';

/** Starting level per skill for each age group (0 = off). */
export const PRESETS: Record<Age, Record<SkillId, number>> = {
  '3+': { counting: 1, addition: 1, subtraction: 0, multiplication: 0, division: 0, patterns: 1, shapes: 1, letters: 1 },
  '5+': { counting: 3, addition: 2, subtraction: 1, multiplication: 0, division: 0, patterns: 2, shapes: 2, letters: 2 },
  '7+': { counting: 4, addition: 3, subtraction: 3, multiplication: 2, division: 1, patterns: 3, shapes: 3, letters: 3 },
  '9+': { counting: 5, addition: 4, subtraction: 4, multiplication: 4, division: 3, patterns: 4, shapes: 4, letters: 4 },
};

export function presetSkills(age: Age): Skills {
  const out = {} as Skills;
  for (const id of SKILL_IDS) {
    const lv = PRESETS[age][id];
    out[id] = { on: lv > 0, level: Math.max(1, lv), streak: 0, struggle: 0 };
  }
  return out;
}

export const clampLevel = (n: number): number => Math.max(1, Math.min(MAX_LEVEL, Math.round(Number(n) || 1)));

/** Heal whatever was saved (or nothing) into a complete, valid set of skills with at least one on. */
export function cleanSkills(raw: unknown): Skills {
  const base = presetSkills(DEFAULT_AGE);
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, Partial<SkillState> | undefined>;
  for (const id of SKILL_IDS) {
    const s = src[id];
    if (!s || typeof s !== 'object') continue;
    base[id] = {
      on: typeof s.on === 'boolean' ? s.on : base[id].on,
      level: clampLevel(s.level ?? base[id].level),
      streak: Math.max(0, Math.floor(Number(s.streak) || 0)),
      struggle: Math.max(0, Math.floor(Number(s.struggle) || 0)),
    };
  }
  if (!SKILL_IDS.some((id) => base[id].on)) base.counting.on = true;
  return base;
}

export const cleanAge = (a: unknown): AgeSetting => ((AGE_GROUPS as readonly string[]).includes(String(a)) ? (a as Age) : 'custom');

/**
 * Saves from before skills existed had one level (1-3) and an easier/auto/harder nudge.
 * They become the toddler skills at that level, with the new grown-up skills off.
 */
export function migrateOldLevel(level: unknown, difficulty: unknown): { skills: Skills; age: AgeSetting } {
  const shift = difficulty === 'easier' ? -1 : difficulty === 'harder' ? 1 : 0;
  const lv = Math.max(1, Math.min(3, Math.round(Number(level) || 1) + shift));
  const skills = presetSkills('3+');
  for (const id of SKILL_IDS) if (skills[id].on) skills[id].level = lv;
  return { skills, age: lv === 1 ? '3+' : 'custom' };
}

export const enabledSkills = (skills: Skills): SkillId[] => SKILL_IDS.filter((id) => skills[id].on);

export interface SkillSetup { skill: SkillId; level: number }
export const setupOf = (skills: Skills): SkillSetup[] => enabledSkills(skills).map((skill) => ({ skill, level: skills[skill].level }));

/** Turn a skill on or off. The last skill left on cannot be turned off. Returns whether anything changed. */
export function toggleSkill(skills: Skills, id: SkillId): boolean {
  if (skills[id].on && enabledSkills(skills).length <= 1) return false;
  skills[id].on = !skills[id].on;
  return true;
}

export function nudgeLevel(skills: Skills, id: SkillId, by: number): boolean {
  const next = clampLevel(skills[id].level + by);
  if (next === skills[id].level) return false;
  skills[id].level = next;
  skills[id].streak = 0;
  skills[id].struggle = 0;
  return true;
}

/** How a skill's level moves as puzzles are solved: three clean ones in a row go up, two rough ones in a row go down. */
export const CLEAN_TO_RISE = 3;
export const ROUGH_TO_FALL = 2;
export function adaptSkill(s: SkillState, misses: readonly number[]): SkillState {
  let { level, streak, struggle } = s;
  for (const m of misses) {
    if (m === 0) { streak++; struggle = 0; }
    else if (m >= 2) { struggle++; streak = 0; }
    else { struggle = 0; } // one slip changes nothing
    if (streak >= CLEAN_TO_RISE && level < MAX_LEVEL) { level++; streak = 0; }
    if (struggle >= ROUGH_TO_FALL && level > 1) { level--; struggle = 0; }
  }
  return { on: s.on, level, streak, struggle };
}
