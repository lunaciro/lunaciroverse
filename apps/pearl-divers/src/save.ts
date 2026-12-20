import { STARTER_FISH, FISH_NAMES, SPECIES, speciesById } from './data';
import { FEEDS_PER_DIVE } from './collection';
import { DEFAULT_DIVE_LENGTH, cleanDiveLength } from './rounds';
import { DEFAULT_AGE, cleanAge, cleanSkills, migrateOldLevel, presetSkills, type AgeSetting, type Skills } from './skills';
import { adoptLegacySettings } from './settings';
import { wrap, unwrap, isEnvelope, type Envelope, type Migrations } from '@lunaciroverse/platform';

export const MAX_NAME = 12;

export interface SaveData {
  name: string; // what the grown-up called this save ('' = "SLOT n")
  pearls: number;
  fish: { id: string; name: string; outfit?: string }[];
  decor: { id: string; x: number; y: number }[];
  diveLength: number; // parents: puzzles per dive (4, 6, 8 or 10; per save)
  age: AgeSetting; // parents: the age group the puzzle skills were last set from ('custom' once changed by hand)
  skills: Skills; // parents: which puzzle skills are on, and the level of each (per save)
  auto: boolean; // parents: let each skill's level rise and fall with how she does
  dives: number;
  goal: string; // what she is saving for, e.g. 'decor:castle' ('' = nothing)
  feedsLeft: number; // feeds left before the fish are full (refilled by finishing a dive)
  tankSeen: number; // widest tank (in screens) she has been shown, to celebrate growth once
  found: string[]; // every collectable species she has ever caught (the fish book)
  paints: string[]; // paint colors she has bought (ids from PAINTS)
  subColor: string; // paint on her submarine ('' = the original yellow)
  decorPaint: Record<string, string>; // decoration id -> paint color, applied to every one of that kind
  outfits: string[]; // outfits she has bought (ids from OUTFITS); worn per fish via fish[i].outfit
}

// Four save slots. Slot 1 keeps the original key, so a game saved before slots
// existed is simply slot 1. Voice, sound and calm mode are device settings (see settings.ts).
//
// Each slot is stored as a versioned envelope { v, data } (see packages/platform/src/envelope.ts).
// Bump SAVE_VERSION and add a step to MIGRATIONS whenever the shape of SaveData needs a real
// transform; normalize() below only heals values and fills in missing fields.
export const SAVE_VERSION = 2;

/** v1 -> v2: puzzle skills replaced the single level; voice/sound/calm moved to device settings. */
function migrateV1(d: unknown): unknown {
  const old: Record<string, unknown> = d && typeof d === 'object' && !Array.isArray(d) ? { ...(d as Record<string, unknown>) } : {};
  if (old.skills === undefined) {
    const m = migrateOldLevel(old.level, old.difficulty);
    old.skills = m.skills;
    old.age = m.age;
  }
  for (const k of ['level', 'difficulty', 'streak', 'struggle', 'voice', 'muted', 'calm']) delete old[k];
  return old;
}

export const MIGRATIONS: Migrations = { 1: migrateV1 };

/** Bring stored data of any version to a clean current SaveData (null if unreadable or from a newer build). */
export function decode(raw: unknown): SaveData | null {
  const data = unwrap(raw, SAVE_VERSION, MIGRATIONS);
  return data === null ? null : normalize(data as Partial<SaveData>);
}

export const encode = (d: SaveData): string => JSON.stringify(wrap(SAVE_VERSION, d));

const KEY = 'pearl-dive-v1';
const ACTIVE_KEY = 'pearl-dive-slot';
export const SLOT_COUNT = 4;
const slotKey = (i: number): string => (i === 0 ? KEY : `${KEY}-s${i}`);

function fresh(): SaveData {
  return {
    name: '',
    pearls: 0,
    fish: STARTER_FISH.map((id, i) => ({ id, name: FISH_NAMES[i] })),
    decor: [
      { id: 'seaweed', x: 36, y: 192 },
      { id: 'rock', x: 262, y: 194 },
    ],
    diveLength: DEFAULT_DIVE_LENGTH,
    age: DEFAULT_AGE,
    skills: presetSkills(DEFAULT_AGE),
    auto: true,
    dives: 0,
    goal: '',
    feedsLeft: FEEDS_PER_DIVE,
    tankSeen: 1,
    found: [...STARTER_FISH],
    paints: ['yellow'],
    subColor: '',
    decorPaint: {},
    outfits: [],
  };
}

/** Erase the game in this slot (device settings are separate and untouched). */
export function resetGame(): void {
  const keep = { name: live.name };
  Object.assign(live, fresh(), keep);
  save();
}

/** Upper-case letters, digits and spaces only (all the pixel font can draw), trimmed and capped. */
export function cleanName(raw: unknown): string {
  return (typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

function normalize(parsed: Partial<SaveData>): SaveData {
  const merged = { ...fresh(), ...parsed };
  merged.skills = cleanSkills(parsed.skills);
  merged.age = cleanAge(merged.age);
  merged.auto = merged.auto !== false;
  // drop anything referring to species we no longer have
  merged.name = cleanName(merged.name);
  merged.diveLength = cleanDiveLength(merged.diveLength);
  merged.pearls = Math.max(0, Math.floor(Number(merged.pearls) || 0)); // heal an old double-charge bug
  merged.goal = typeof merged.goal === 'string' ? merged.goal : '';
  merged.feedsLeft = Math.min(FEEDS_PER_DIVE, Math.max(0, Math.floor(Number(merged.feedsLeft) || 0)));
  merged.fish = merged.fish.filter((f) => speciesById(f.id).id === f.id);
  // the book remembers every collectable species she has found or still owns
  const collectable = new Set(SPECIES.map((sp) => sp.id));
  merged.found = [...new Set([...(parsed.found ?? []), ...merged.fish.map((f) => f.id)])].filter((id) => collectable.has(id));
  // the tank has no cap now: fish that were only in the book (old 40-fish limit) move in
  const inTank = new Set(merged.fish.map((f) => f.id));
  for (const id of merged.found) {
    if (inTank.has(id)) continue;
    const used = new Set(merged.fish.map((f) => f.name));
    const free = FISH_NAMES.filter((n) => !used.has(n));
    const name = free.length ? free[0] : `${FISH_NAMES[0]} ${merged.fish.length + 1}`;
    merged.fish.push({ id, name });
  }
  return merged;
}

// Slots holding a save this build cannot read (written by a newer build). They must never be
// overwritten, copied over or offered as empty: a player who opens an older cached build would
// otherwise lose their progress. Filled in by readSlot, checked by write.
const locked = new Set<number>();

function readSlot(i: number): SaveData | null {
  locked.delete(i);
  try {
    const raw = localStorage.getItem(slotKey(i));
    if (!raw) return null;
    const d = decode(JSON.parse(raw));
    if (d === null) locked.add(i);
    return d;
  } catch {
    return null;
  }
}

function readActive(): number {
  try {
    const v = Number(localStorage.getItem(ACTIVE_KEY));
    return Number.isInteger(v) && v >= 0 && v < SLOT_COUNT ? v : 0;
  } catch {
    return 0;
  }
}

/** One-time safety copy of each slot still in the pre-envelope format, taken before anything can save over it. */
function backupLegacySaves(): void {
  for (let i = 0; i < SLOT_COUNT; i++) {
    try {
      const key = slotKey(i);
      const raw = localStorage.getItem(key);
      if (!raw || isEnvelope(JSON.parse(raw)) || localStorage.getItem(`${key}-backup-v1`) !== null) continue;
      localStorage.setItem(`${key}-backup-v1`, raw);
    } catch {
      /* storage unavailable or full: skip, the upgrade must not depend on it */
    }
  }
}
backupLegacySaves();

let activeSlot = readActive();

function load(): SaveData {
  try {
    if (typeof location !== 'undefined' && /[?&]reset\b/.test(location.search)) {
      localStorage.removeItem(slotKey(activeSlot));
    }
  } catch {
    /* storage unavailable */
  }
  // saves from before settings were split out: adopt the active slot's voice/sound/calm once
  try {
    const raw = localStorage.getItem(slotKey(activeSlot));
    if (raw) {
      const p = JSON.parse(raw) as Record<string, unknown>;
      adoptLegacySettings((p && 'data' in p ? p.data : p) as Record<string, never>);
    }
  } catch {
    /* unreadable: nothing to adopt */
  }
  return readSlot(activeSlot) ?? fresh(); // if the slot is locked this plays unsaved rather than overwrite it
}

type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

// The one live copy of the active slot. Everyone else sees it read-only: change it with
// update(), which saves (and so tells sync) for you. A direct assignment will not compile.
const live: SaveData = load();
export const state: DeepReadonly<SaveData> = live;

type ChangeListener = (slot: number) => void;
const listeners = new Set<ChangeListener>();

/** Be told whenever a slot is written (the hook cloud sync attaches to). Returns an unsubscribe. */
export function onSaveChange(fn: ChangeListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = (slot: number): void => listeners.forEach((fn) => fn(slot));

function write(slot: number, d: SaveData): boolean {
  if (locked.has(slot)) return false;
  try {
    localStorage.setItem(slotKey(slot), encode(d));
  } catch {
    return false;
  }
  emit(slot);
  return true;
}

function save(): void {
  write(activeSlot, live);
}

/** Change the active game, then save it. The only way to modify `state`. */
export function update(change: (draft: SaveData) => void): void {
  change(live);
  save();
}

export const getActiveSlot = (): number => activeSlot;

export interface SlotSummary {
  name: string; // custom name or "SLOT n"
  custom: boolean;
  pearls: number;
  fish: number;
  found: number;
  locked?: true; // holds a save from a newer build: shown as taken, can't be opened or changed
}

/** What is in each slot (null = empty). The active slot is read live. */
export function slotSummaries(): (SlotSummary | null)[] {
  return Array.from({ length: SLOT_COUNT }, (_, i) => {
    const d = i === activeSlot ? live : readSlot(i);
    if (locked.has(i)) return { name: `SLOT ${i + 1}`, custom: false, pearls: 0, fish: 0, found: 0, locked: true };
    return d ? { name: d.name || `SLOT ${i + 1}`, custom: !!d.name, pearls: d.pearls, fish: d.fish.length, found: d.found.length } : null;
  });
}

/** The display name of the slot being played. */
export const activeSlotName = (): string => state.name || `SLOT ${activeSlot + 1}`;

/** Rename a slot that has a game in it. Returns false if it is empty. */
export function renameSlot(i: number, raw: string): boolean {
  const name = cleanName(raw);
  if (i === activeSlot) {
    update((d) => void (d.name = name));
    return true;
  }
  const d = readSlot(i);
  if (!d) return false;
  d.name = name;
  return write(i, d);
}

/** Switch to another slot (starting a fresh game there if it is empty). */
export function switchSlot(i: number): void {
  if (i === activeSlot || i < 0 || i >= SLOT_COUNT) return;
  const stored = readSlot(i);
  if (locked.has(i)) return;
  save();
  const next = stored ?? fresh();
  activeSlot = i;
  try {
    localStorage.setItem(ACTIVE_KEY, String(i));
  } catch {
    /* ignore */
  }
  for (const k of Object.keys(live)) delete (live as unknown as Record<string, unknown>)[k];
  Object.assign(live, next);
  save();
}

/** Copy the current game into the first empty slot. Returns the slot, or null if none is free. */
export function copyToFreeSlot(): number | null {
  save();
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (i !== activeSlot && readSlot(i) === null && !locked.has(i)) {
      const copy = { ...live, name: live.name ? cleanName(`${live.name.slice(0, 7).trim()} COPY`) : '' };
      return write(i, copy) ? i : null;
    }
  }
  return null;
}

// ---- Moving saves between devices (and across the move to a new address) ----
// A save file holds each slot's stored envelope. Device settings are not in it: a voice that
// exists on one tablet may not exist on another. Importing never overwrites anything.

export interface SaveFile {
  app: 'pearl-divers';
  format: 1;
  exportedAt: string;
  slots: (Envelope<unknown> | null)[];
}

export type ImportResult = { ok: true; loaded: number; skipped: number } | { ok: false; reason: 'not-a-save-file' };

/** Every slot as JSON text (null for an empty slot). The active game is saved first. */
export function exportSaves(): string {
  save();
  const slots = Array.from({ length: SLOT_COUNT }, (_, i): Envelope<unknown> | null => {
    try {
      const raw = localStorage.getItem(slotKey(i));
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isEnvelope(parsed) ? parsed : wrap(1, parsed); // a slot still in the pre-envelope format
    } catch {
      return null;
    }
  });
  const file: SaveFile = { app: 'pearl-divers', format: 1, exportedAt: new Date().toISOString(), slots };
  return JSON.stringify(file);
}

function parseSaveFile(text: string): SaveFile | null {
  try {
    const f = JSON.parse(text) as Partial<SaveFile> | null;
    if (!f || typeof f !== 'object' || f.app !== 'pearl-divers' || f.format !== 1) return null;
    return Array.isArray(f.slots) && f.slots.length <= SLOT_COUNT ? (f as SaveFile) : null;
  } catch {
    return null;
  }
}

/** Anything stored in a slot, even unreadable text, counts as taken: import never replaces it. */
const slotTaken = (i: number): boolean => {
  try {
    return localStorage.getItem(slotKey(i)) !== null;
  } catch {
    return true;
  }
};

/**
 * Put each saved game from a save file into its own slot if that is empty, else the first empty
 * slot; games that do not fit, or that this build cannot read, are skipped. The caller should
 * reload the page after a successful import so the game re-reads storage.
 */
export function importSaves(text: string): ImportResult {
  const file = parseSaveFile(text);
  if (!file) return { ok: false, reason: 'not-a-save-file' };
  let loaded = 0;
  let skipped = 0;
  file.slots.forEach((entry, i) => {
    if (entry === null) return;
    const data = isEnvelope(entry) ? decode(entry) : null; // anything else would be read as an old bare save
    const target = [i, ...Array.from({ length: SLOT_COUNT }, (_, k) => k)].find((k) => !slotTaken(k));
    if (data === null || target === undefined) {
      skipped++;
      return;
    }
    try {
      localStorage.setItem(slotKey(target), encode(data));
      loaded++;
    } catch {
      skipped++;
    }
  });
  return { ok: true, loaded, skipped };
}
