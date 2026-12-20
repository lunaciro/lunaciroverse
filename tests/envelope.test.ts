import { describe, expect, it } from 'vitest';
import { unwrap, wrap } from '../src/platform/envelope';

const migrations = {
  1: (d: unknown) => ({ ...(d as object), two: true }),
  2: (d: unknown) => ({ ...(d as object), three: true }),
};

describe('envelope', () => {
  it('wraps data with its version', () => {
    expect(wrap(3, { a: 1 })).toEqual({ v: 3, data: { a: 1 } });
  });
  it('treats data without an envelope as the bare (v1) version and upgrades it', () => {
    expect(unwrap({ a: 1 }, 3, migrations)).toEqual({ a: 1, two: true, three: true });
  });
  it('upgrades from the stored version only', () => {
    expect(unwrap(wrap(2, { a: 1 }), 3, migrations)).toEqual({ a: 1, three: true });
  });
  it('leaves current data alone', () => {
    expect(unwrap(wrap(3, { a: 1 }), 3, migrations)).toEqual({ a: 1 });
  });
  it('refuses data from a newer build instead of misreading it', () => {
    expect(unwrap(wrap(4, { a: 1 }), 3, migrations)).toBeNull();
  });
  it('refuses data when a migration step is missing', () => {
    expect(unwrap(wrap(1, {}), 3, { 1: migrations[1] })).toBeNull();
  });
});
