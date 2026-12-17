import { r2, sum } from './money';

export type ShareMode = 'fixed' | 'percent';
export interface Share { bucketId: number; mode: ShareMode; value: number }
export interface Allocation {
  amounts: Record<number, number>;
  fixedTotal: number;
  /** What percentages are taken from: salary less fixed amounts. */
  remainder: number;
  percentTotal: number;
  allocated: number;
  /** Positive: still to give a job. Negative: promised more than there is. */
  left: number;
}

/** Fixed amounts first, then percentages of whatever is left. */
export function allocate(salary: number, shares: Share[]): Allocation {
  const fixedTotal = sum(shares.filter((s) => s.mode === 'fixed').map((s) => s.value));
  const remainder = Math.max(0, r2(salary - fixedTotal));
  const percents = shares.filter((s) => s.mode === 'percent' && s.value > 0);
  const percentTotal = r2(percents.reduce((a, s) => a + s.value, 0));
  const amounts: Record<number, number> = {};
  for (const s of shares) amounts[s.bucketId] = s.mode === 'fixed' ? r2(s.value) : r2((remainder * s.value) / 100);
  // When percentages add to exactly 100, put rounding kobo on the last one so "left" is exactly 0.
  if (percentTotal === 100 && percents.length) {
    const last = percents[percents.length - 1].bucketId;
    const others = sum(percents.slice(0, -1).map((s) => amounts[s.bucketId]));
    amounts[last] = r2(remainder - others);
  }
  const allocated = sum(Object.values(amounts));
  return { amounts, fixedTotal, remainder, percentTotal, allocated, left: r2(salary - allocated) };
}
