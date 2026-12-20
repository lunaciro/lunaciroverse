import { describe, expect, it } from 'vitest';
import { MAX_NAME, cleanName } from '../src/save';

describe('cleanName', () => {
  it('upper-cases and keeps letters, digits and single spaces', () => {
    expect(cleanName("  Diya's   game! ")).toBe('DIYAS GAME');
  });
  it('caps the length', () => {
    expect(cleanName('abcdefghijklmnopqrstuvwxyz')).toHaveLength(MAX_NAME);
  });
  it('handles junk', () => {
    expect(cleanName(undefined)).toBe('');
    expect(cleanName(42)).toBe('42');
  });
});
