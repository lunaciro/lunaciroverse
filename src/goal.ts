// "Saving for" goal: she picks one thing she is saving up for, the tank shows how close she is, and the
// shop gently asks "still want it?" before she spends pearls that would set the goal back. Pure logic, tested.
import { OUTFITS, PAINTS, decorById, DECOR } from './data';

export type GoalKind = 'decor' | 'paint' | 'outfit';
export const goalKey = (kind: GoalKind, id: string): string => `${kind}:${id}`;

export interface GoalInfo {
  key: string;
  name: string;
  price: number;
  tex: string;
}

interface Owned {
  paints: readonly string[];
  outfits: readonly string[];
}

/** What the goal is, or null if there is none, it is not a real item, or she already owns it (paints and outfits are one-off). */
export function goalInfo(key: string, owned: Owned): GoalInfo | null {
  const [kind, id] = key.split(':');
  if (kind === 'decor') {
    if (!DECOR.some((d) => d.id === id)) return null;
    const d = decorById(id);
    return { key, name: d.name, price: d.price, tex: d.tex };
  }
  if (kind === 'paint') {
    const p = PAINTS.find((x) => x.id === id);
    return p && !owned.paints.includes(id) ? { key, name: `${p.name} paint`, price: p.price, tex: 'ico_paint' } : null;
  }
  if (kind === 'outfit') {
    const o = OUTFITS.find((x) => x.id === id);
    return o && !owned.outfits.includes(id) ? { key, name: o.name, price: o.price, tex: o.tex } : null;
  }
  return null;
}

/** Should the shop ask "still want it?" The purchase is not the goal, she can pay for it, and it would leave her short of the goal. */
export function shouldNudge(goal: GoalInfo | null, itemKey: string, itemPrice: number, pearls: number): boolean {
  if (!goal || goal.key === itemKey) return false;
  if (pearls < itemPrice) return false; // she cannot buy it anyway
  return pearls - itemPrice < goal.price;
}

export const pearlsToGo = (goal: GoalInfo, pearls: number): number => Math.max(0, goal.price - pearls);
