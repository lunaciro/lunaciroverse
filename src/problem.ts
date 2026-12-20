// Math problems for the grown-ups gate (pure, so it can be tested).
export interface Problem {
  text: string;
  answer: number;
}

/** Always basic multiplication, both numbers under 10 (answer 12+, so a toddler's tap rarely lands it). */
export function makeProblem(rand: () => number = Math.random): Problem {
  const r = (lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));
  const a = r(3, 9);
  const b = r(4, 9);
  return { text: `${a} X ${b} = ?`, answer: a * b };
}
