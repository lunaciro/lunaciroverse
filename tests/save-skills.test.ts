import { afterEach, describe, expect, it, vi } from 'vitest';

function fakeStorage(initial: Record<string, string>) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
async function loadWith(saved: unknown) {
  vi.resetModules();
  vi.stubGlobal('localStorage', fakeStorage(saved === undefined ? {} : { 'pearl-dive-v1': JSON.stringify(saved) }));
  return import('../src/save');
}
afterEach(() => vi.unstubAllGlobals());

describe('puzzle skills in saves', () => {
  it('a new game starts as the toddler game with auto levels on', async () => {
    const { state } = await loadWith(undefined);
    expect(state.age).toBe('3+');
    expect(state.auto).toBe(true);
    expect(state.skills.counting.on).toBe(true);
    expect(state.skills.multiplication.on).toBe(false);
  });

  it('an old save (one level, easier/harder nudge) becomes per-skill levels and loses the old fields', async () => {
    const { state } = await loadWith({ pearls: 12, level: 2, difficulty: 'harder', streak: 1, struggle: 0 });
    expect(state.pearls).toBe(12);
    expect(state.skills.addition.level).toBe(3);
    expect(state.skills.letters.level).toBe(3);
    expect(state.skills.subtraction.on).toBe(false);
    expect(state.age).toBe('custom');
    for (const k of ['level', 'difficulty', 'streak', 'struggle']) expect(k in state).toBe(false);
  });

  it('keeps what a grown-up set, and heals nonsense', async () => {
    const skills = { multiplication: { on: true, level: 4, streak: 1, struggle: 0 }, counting: { on: false, level: 2 }, letters: { on: 'yes', level: 'x' } };
    const { state } = await loadWith({ age: '7+', auto: false, skills });
    expect(state.age).toBe('7+');
    expect(state.auto).toBe(false);
    expect(state.skills.multiplication).toMatchObject({ on: true, level: 4, streak: 1 });
    expect(state.skills.counting.on).toBe(false);
    expect(state.skills.letters.level).toBe(1);
    const bad = await loadWith({ age: 'banana', skills: {} });
    expect(bad.state.age).toBe('custom');
  });
});
