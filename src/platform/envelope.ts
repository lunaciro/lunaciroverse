// Versioned save envelope. Every save is stored as { v, data } so any game's state can be
// upgraded when its shape changes, and so a cloud copy knows which version it holds.
// Pure and game-agnostic: this is meant to move into a shared platform package.

export interface Envelope<T> {
  v: number;
  data: T;
}

/** One step per version: `migrations[n]` turns version n data into version n + 1 data. */
export type Migrations = Record<number, (data: unknown) => unknown>;

export const wrap = <T>(v: number, data: T): Envelope<T> => ({ v, data });

export const isEnvelope = (x: unknown): x is Envelope<unknown> =>
  typeof x === 'object' && x !== null && typeof (x as Envelope<unknown>).v === 'number' && 'data' in x;

/**
 * Read stored data of any age and bring it to `current`.
 * Anything without an envelope is treated as version `bare` (saves from before envelopes existed).
 * Returns null if the data is from a newer version than this build understands, so an old
 * build never loads (and then overwrites) a save it cannot read.
 */
export function unwrap(raw: unknown, current: number, migrations: Migrations, bare = 1): unknown {
  let v = bare;
  let data = raw;
  if (isEnvelope(raw)) {
    v = raw.v;
    data = raw.data;
  }
  if (v > current) return null;
  for (; v < current; v++) {
    const step = migrations[v];
    if (!step) return null;
    data = step(data);
  }
  return data;
}
