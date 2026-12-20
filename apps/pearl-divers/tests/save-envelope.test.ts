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
async function loadWith(initial: Record<string, unknown>) {
  vi.resetModules();
  const store = fakeStorage(Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)])));
  vi.stubGlobal('localStorage', store);
  const save = await import('../src/save');
  const settings = await import('../src/settings');
  return { ...save, ...settings, store };
}
afterEach(() => vi.unstubAllGlobals());

describe('versioned saves', () => {
  it('writes the current version as an envelope', async () => {
    const m = await loadWith({});
    m.update((d) => void (d.pearls = 7));
    const stored = JSON.parse(m.store.m.get('pearl-dive-v1')!);
    expect(stored.v).toBe(m.SAVE_VERSION);
    expect(stored.data.pearls).toBe(7);
  });

  it('reads an envelope back', async () => {
    const first = await loadWith({});
    first.update((d) => void (d.pearls = 9));
    const m = await loadWith({ 'pearl-dive-v1': JSON.parse(first.store.m.get('pearl-dive-v1')!) });
    expect(m.state.pearls).toBe(9);
  });

  it('upgrades a bare pre-envelope save and keeps its progress', async () => {
    const m = await loadWith({ 'pearl-dive-v1': { pearls: 12, dives: 3, voice: 'Samantha', muted: true, calm: true } });
    expect(m.state.pearls).toBe(12);
    expect(m.state.dives).toBe(3);
    for (const k of ['voice', 'muted', 'calm']) expect(k in m.state).toBe(false);
  });

  it('keeps every field of a full save written by the previous release, in every slot', async () => {
    const old = (n: number) => ({
      name: `KID ${n}`, pearls: 120 + n, dives: 15 + n, goal: 'decor:castle', feedsLeft: 2, tankSeen: 3,
      fish: [{ id: 'clownfish', name: 'BOB', outfit: 'hat' }, { id: 'reefshark', name: 'JAWS' }],
      decor: [{ id: 'seaweed', x: 40, y: 190 }, { id: 'castle', x: 150, y: 180 }],
      found: ['clownfish', 'reefshark'], paints: ['yellow', 'pink'], subColor: 'pink', decorPaint: { castle: 'pink' },
      outfits: ['hat'], diveLength: 8, age: 'custom', auto: false,
      skills: { numbers: { on: false, level: 3 } },
      voice: 'Samantha', muted: true, calm: true,
    });
    const m = await loadWith({
      'pearl-dive-v1': old(0), 'pearl-dive-v1-s1': old(1), 'pearl-dive-v1-s2': old(2), 'pearl-dive-slot': 0,
    });
    const s = m.state;
    expect(s).toMatchObject({ name: 'KID 0', pearls: 120, dives: 15, goal: 'decor:castle', tankSeen: 3, diveLength: 8, auto: false, subColor: 'pink', outfits: ['hat'], paints: ['yellow', 'pink'], decorPaint: { castle: 'pink' } });
    expect(s.fish.map((f) => f.name)).toEqual(['BOB', 'JAWS']);
    expect(s.fish[0].outfit).toBe('hat');
    expect(s.decor).toEqual([{ id: 'seaweed', x: 40, y: 190 }, { id: 'castle', x: 150, y: 180 }]);
    expect(s.found).toEqual(expect.arrayContaining(['clownfish', 'reefshark']));
    expect(m.settings).toEqual({ voice: 'Samantha', muted: true, calm: true });
    const sums = m.slotSummaries();
    expect(sums[1]).toMatchObject({ name: 'KID 1', pearls: 121 });
    expect(sums[2]).toMatchObject({ name: 'KID 2', pearls: 122 });
  });

  describe('backs up old-format saves once', () => {
    const OLD = { pearls: 12, dives: 3 };
    const rawOf = (m: { store: { m: Map<string, string> } }, key: string) => m.store.m.get(key);

    it('copies each old-format slot, exactly, before the first save', async () => {
      const m = await loadWith({ 'pearl-dive-v1': OLD, 'pearl-dive-v1-s2': { pearls: 5 } });
      m.update((d) => void (d.pearls = 99));
      expect(JSON.parse(rawOf(m, 'pearl-dive-v1-backup-v1')!)).toEqual(OLD);
      expect(JSON.parse(rawOf(m, 'pearl-dive-v1-s2-backup-v1')!)).toEqual({ pearls: 5 });
      expect(rawOf(m, 'pearl-dive-v1-s1-backup-v1')).toBeUndefined(); // empty slot: nothing to back up
    });

    it('does not overwrite an existing backup, or back up a saved envelope', async () => {
      const m = await loadWith({
        'pearl-dive-v1': OLD,
        'pearl-dive-v1-backup-v1': { pearls: 1 },
        'pearl-dive-v1-s1': { v: 2, data: { pearls: 7 } },
      });
      expect(JSON.parse(rawOf(m, 'pearl-dive-v1-backup-v1')!)).toEqual({ pearls: 1 });
      expect(rawOf(m, 'pearl-dive-v1-s1-backup-v1')).toBeUndefined();
    });

    it('still loads when the backup cannot be written', async () => {
      vi.resetModules();
      const store = fakeStorage({ 'pearl-dive-v1': JSON.stringify(OLD) });
      store.setItem = () => { throw new Error('quota'); };
      vi.stubGlobal('localStorage', store);
      const m = await import('../src/save');
      expect(m.state.pearls).toBe(12);
    });
  });

  it('moves voice, sound and calm from an old save into device settings, once', async () => {
    const m = await loadWith({ 'pearl-dive-v1': { voice: 'Samantha', muted: true, calm: true } });
    expect(m.settings).toEqual({ voice: 'Samantha', muted: true, calm: true });
    expect(JSON.parse(m.store.m.get('pearl-divers-settings')!)).toEqual(m.settings);
    // once settings exist, an old slot no longer overrides them
    const again = await loadWith({
      'pearl-dive-v1': { voice: 'Other', muted: false },
      'pearl-divers-settings': { voice: 'Samantha', muted: true, calm: false },
    });
    expect(again.settings).toEqual({ voice: 'Samantha', muted: true, calm: false });
  });

  it('does not load a save written by a newer build', async () => {
    const m = await loadWith({ 'pearl-dive-v1': { v: 999, data: { pearls: 500 } } });
    expect(m.state.pearls).toBe(0);
  });

  describe('a save from a newer build is never overwritten', () => {
    const NEWER = { v: 999, data: { pearls: 500 } };
    const raw = (m: { store: { m: Map<string, string> } }, key: string) => JSON.parse(m.store.m.get(key)!) as unknown;

    it('keeps the active slot intact when the game is played and saved', async () => {
      const m = await loadWith({ 'pearl-dive-v1': NEWER });
      m.update((d) => void (d.pearls = 3));
      expect(raw(m, 'pearl-dive-v1')).toEqual(NEWER);
    });

    it('does not switch to a newer slot, and leaves it intact', async () => {
      const m = await loadWith({ 'pearl-dive-v1-s1': NEWER });
      m.switchSlot(1);
      expect(m.getActiveSlot()).toBe(0);
      expect(raw(m, 'pearl-dive-v1-s1')).toEqual(NEWER);
    });

    it('does not treat a newer slot as free when copying, and shows it as taken', async () => {
      const m = await loadWith({ 'pearl-dive-v1-s1': NEWER });
      expect(m.copyToFreeSlot()).toBe(2);
      expect(raw(m, 'pearl-dive-v1-s1')).toEqual(NEWER);
      expect(m.slotSummaries()[1]).toMatchObject({ locked: true });
    });
  });

  it('update() changes the game and saves it in one step', async () => {
    const m = await loadWith({});
    m.update((d) => void d.fish.push({ id: 'clownfish', name: 'BOB' }));
    expect(m.state.fish.at(-1)?.name).toBe('BOB');
    expect(JSON.parse(m.store.m.get('pearl-dive-v1')!).data.fish.at(-1).name).toBe('BOB');
  });

  it('tells listeners which slot was written', async () => {
    const m = await loadWith({});
    const seen: number[] = [];
    const off = m.onSaveChange((slot) => seen.push(slot));
    m.update((d) => void (d.pearls = 1));
    m.switchSlot(2);
    off();
    m.update((d) => void (d.pearls = 2));
    expect(seen).toEqual([0, 0, 2]); // the update, then switching writes the old slot and the new one
  });
});
