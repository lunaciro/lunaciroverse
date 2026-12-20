import { afterEach, describe, expect, it, vi } from 'vitest';

function fakeStorage(initial: Record<string, string>) {
  const m = new Map(Object.entries(initial));
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
async function loadWith(initial: Record<string, string>) {
  vi.resetModules();
  const store = fakeStorage(initial);
  vi.stubGlobal('localStorage', store);
  const save = await import('../src/save');
  return { ...save, store };
}
afterEach(() => vi.unstubAllGlobals());

const SLOT = (i: number): string => (i === 0 ? 'pearl-dive-v1' : `pearl-dive-v1-s${i}`);
const env = (pearls: number, name = ''): { v: number; data: { name: string; pearls: number } } => ({ v: 2, data: { name, pearls } });
const stored = (m: { store: { m: Map<string, string> } }, i: number): { v: number; data: { pearls: number; name: string } } =>
  JSON.parse(m.store.m.get(SLOT(i))!);
const fileOf = (slots: unknown[]): string => JSON.stringify({ app: 'pearl-divers', format: 1, exportedAt: '2026-12-18T00:00:00.000Z', slots });
const snapshot = (m: { store: { m: Map<string, string> } }): [string, string][] => [...m.store.m.entries()].sort(([a], [b]) => a.localeCompare(b));

describe('save export and import', () => {
  it('round trip restores every slot into a fresh device', async () => {
    const source = await loadWith({ [SLOT(0)]: JSON.stringify(env(5, 'ONE')), [SLOT(2)]: JSON.stringify(env(8, 'THREE')) });
    const text = source.exportSaves();

    const target = await loadWith({});
    expect(target.importSaves(text)).toEqual({ ok: true, loaded: 2, skipped: 0 });
    expect(stored(target, 0).data).toMatchObject({ pearls: 5, name: 'ONE' });
    expect(stored(target, 2).data).toMatchObject({ pearls: 8, name: 'THREE' });
    expect(target.store.m.has(SLOT(1))).toBe(false);
    expect(target.store.m.has(SLOT(3))).toBe(false);
  });

  it('never overwrites an occupied slot', async () => {
    const existing = JSON.stringify(env(1, 'MINE'));
    const m = await loadWith({ [SLOT(0)]: existing });
    expect(m.importSaves(fileOf([env(9, 'THEIRS'), null, null, null]))).toEqual({ ok: true, loaded: 1, skipped: 0 });
    expect(m.store.m.get(SLOT(0))).toBe(existing);
    expect(stored(m, 1).data).toMatchObject({ pearls: 9, name: 'THEIRS' });
  });

  it('skips what does not fit', async () => {
    const m = await loadWith(Object.fromEntries([0, 1, 2, 3].map((i) => [SLOT(i), JSON.stringify(env(i + 1))])));
    const before = snapshot(m);
    expect(m.importSaves(fileOf([env(7), env(8), null, null]))).toEqual({ ok: true, loaded: 0, skipped: 2 });
    expect(snapshot(m)).toEqual(before);
  });

  it('skips a slot written by a newer build', async () => {
    const m = await loadWith({});
    expect(m.importSaves(fileOf([env(3), { v: 99, data: { pearls: 1 } }, null, null]))).toEqual({ ok: true, loaded: 1, skipped: 1 });
    expect(stored(m, 0).data.pearls).toBe(3);
    expect(m.store.m.has(SLOT(1))).toBe(false);
  });

  it('leaves a slot locked by a newer build alone', async () => {
    const newer = JSON.stringify({ v: 99, data: { pearls: 50 } });
    const m = await loadWith({ [SLOT(0)]: JSON.stringify(env(1)), [SLOT(1)]: newer });
    expect(m.importSaves(fileOf([env(6), null, null, null]))).toEqual({ ok: true, loaded: 1, skipped: 0 });
    expect(m.store.m.get(SLOT(1))).toBe(newer);
    expect(stored(m, 2).data.pearls).toBe(6);
  });

  it('skips entries that are not saves instead of importing a blank game', async () => {
    const m = await loadWith({});
    expect(m.importSaves(fileOf(['junk', 7, {}, { v: 'two', data: {} }]))).toEqual({ ok: true, loaded: 0, skipped: 4 });
    expect(snapshot(m)).toEqual([]);
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['an empty object', '{}'],
    ['another app', JSON.stringify({ app: 'jigsaw', format: 1, exportedAt: 'x', slots: [] })],
    ['another format', JSON.stringify({ app: 'pearl-divers', format: 2, exportedAt: 'x', slots: [] })],
    ['slots that are not an array', JSON.stringify({ app: 'pearl-divers', format: 1, exportedAt: 'x', slots: {} })],
    ['more slots than the game has', fileOf([null, null, null, null, null])],
  ])('rejects %s and changes nothing', async (_name, text) => {
    const m = await loadWith({ [SLOT(0)]: JSON.stringify(env(4)) });
    const before = snapshot(m);
    expect(m.importSaves(text)).toEqual({ ok: false, reason: 'not-a-save-file' });
    expect(snapshot(m)).toEqual(before);
  });
});
