/** Dates are plain 'YYYY-MM-DD' strings in the phone's local time. Never use toISOString(): it is UTC. */
export type ISODate = string;
export type YM = { month: number; year: number };
export type Frequency = 'weekly' | 'monthly' | 'yearly';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const p2 = (n: number) => String(n).padStart(2, '0');

export const iso = (y: number, m: number, d: number): ISODate => `${y}-${p2(m)}-${p2(d)}`;
export const toISO = (d: Date): ISODate => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const today = (): ISODate => toISO(new Date());
export const parts = (s: ISODate) => {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
};
export const toDate = (s: ISODate) => {
  const { y, m, d } = parts(s);
  return new Date(y, m - 1, d);
};
export const isISODate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(toDate(s)) === s;

export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
export const monthEnd = ({ month, year }: YM): ISODate => iso(year, month, daysInMonth(year, month));
export const monthStart = ({ month, year }: YM): ISODate => iso(year, month, 1);
export const ymOf = (s: ISODate): YM => ({ month: parts(s).m, year: parts(s).y });
export const currentYM = (): YM => ymOf(today());
export const shiftYM = ({ month, year }: YM, by: number): YM => {
  const i = year * 12 + (month - 1) + by;
  return { month: (((i % 12) + 12) % 12) + 1, year: Math.floor(i / 12) };
};
export const ymKey = ({ month, year }: YM) => year * 12 + month - 1;

/** `n` months after `from`, clamped to the month's length. Always count from the original date so the 31st never drifts. */
export function addMonths(from: ISODate, n: number): ISODate {
  const { y, m, d } = parts(from);
  const t = shiftYM({ month: m, year: y }, n);
  return iso(t.year, t.month, Math.min(d, daysInMonth(t.year, t.month)));
}
export function addDays(from: ISODate, n: number): ISODate {
  const { y, m, d } = parts(from);
  return toISO(new Date(y, m - 1, d + n));
}
export const daysBetween = (a: ISODate, b: ISODate) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);

/** Next occurrence after `due`. `anchorDay` is the day the user chose (e.g. 31), so short months clamp without drifting. */
export function nextDue(due: ISODate, freq: Frequency, anchorDay: number): ISODate {
  if (freq === 'weekly') return addDays(due, 7);
  const { y, m } = parts(due);
  const t = shiftYM({ month: m, year: y }, freq === 'monthly' ? 1 : 12);
  return iso(t.year, t.month, Math.min(anchorDay, daysInMonth(t.year, t.month)));
}

export const monthLabel = ({ month, year }: YM) => `${MONTHS[month - 1]} ${year}`;
export const monthShort = (m: number) => MONTHS[m - 1].slice(0, 3);
export const dateLabel = (s: ISODate) => {
  const { y, m, d } = parts(s);
  return `${d} ${monthShort(m)} ${y}`;
};
export const dayLabel = (s: ISODate) => {
  const { m, d } = parts(s);
  return `${d} ${monthShort(m)}`;
};
export function dueLabel(s: ISODate, now = today()): string {
  const n = daysBetween(now, s);
  if (n < -1) return `${-n} days late`;
  if (n === -1) return '1 day late';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n < 14) return `In ${n} days`;
  return dayLabel(s);
}
