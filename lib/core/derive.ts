import type { Debt, Holding, Plan, Snapshot, TradeRow } from '../db/types';
import { allocate, type Allocation } from './allocation';
import { addMonths, daysBetween, iso, currentYM, daysInMonth, monthEnd, parts, shiftYM, today, ymKey, type ISODate, type YM } from './dates';
import { debtState, payoff, type DebtState, type Payoff } from './debts';
import { position, tradeCash, type Position } from './holdings';
import { r2, sum } from './money';

/** A month, or a whole year when month is null. */
export type Period = { year: number; month: number | null };
export const inPeriod = (d: ISODate, p: Period) => { const x = parts(d); return x.y === p.year && (p.month === null || x.m === p.month); };
export const periodEnd = (p: Period): ISODate => (p.month === null ? iso(p.year, 12, 31) : monthEnd({ month: p.month, year: p.year }));

// ── Cash ──────────────────────────────────────────────────────────────────
interface Flow { date: ISODate; amount: number; createdAt: string }
export function cashFlows(s: Snapshot): Flow[] {
  const dir = new Map(s.debts.map((d) => [d.id, d.direction]));
  return [
    ...s.income.map((r) => ({ date: r.date, amount: r.amount, createdAt: r.createdAt })),
    ...s.expenses.map((r) => ({ date: r.date, amount: -r.amount, createdAt: r.createdAt })),
    ...s.trades.map((r) => ({ date: r.date, amount: tradeCash(r), createdAt: r.createdAt })),
    ...s.goalEntries.map((r) => ({ date: r.date, amount: -r.amount, createdAt: r.createdAt })),
    ...s.debts.filter((d) => d.cashMoved).map((d) => ({ date: d.startDate, amount: d.direction === 'owe' ? d.principal : -d.principal, createdAt: d.createdAt })),
    ...s.debtPayments.map((r) => ({ date: r.date, amount: dir.get(r.debtId) === 'owe' ? -r.amount : r.amount, createdAt: r.createdAt })),
  ];
}
/** null until a balance has been typed in on or before that day. */
export function cashAt(s: Snapshot, asOf: ISODate, flows = cashFlows(s)): number | null {
  const cp = s.checkpoints.filter((c) => c.date <= asOf).pop(); // loaded in date, id order
  if (!cp) return null;
  return sum([cp.amount, ...flows.filter((f) => f.date <= asOf && (f.date > cp.date || (f.date === cp.date && f.createdAt > cp.createdAt))).map((f) => f.amount)]);
}

// ── Holdings, debts, goals ────────────────────────────────────────────────
export type HoldingView = Holding & Position;
export const holdingsAt = (s: Snapshot, asOf: ISODate): HoldingView[] =>
  s.holdings.map((h) => ({ ...h, ...position(h.assetType, s.trades.filter((t) => t.investmentId === h.id), s.prices.filter((p) => p.investmentId === h.id), asOf) }));

export const monthlyRate = (d: Debt) => (d.interest === 'monthly' ? d.rate : 0);
export type DebtView = Debt & DebtState & { payoff: Payoff; clearsOn: ISODate | null; nextPayment: ISODate | null };
export function debtView(s: Snapshot, d: Debt, asOf: ISODate): DebtView {
  const pays = s.debtPayments.filter((p) => p.debtId === d.id);
  const st = debtState(d, pays, asOf);
  const po = payoff(st.balance, monthlyRate(d), d.payment);
  let nextPayment: ISODate | null = null;
  if (!st.cleared && asOf >= d.startDate) {
    if (d.payDay) {
      // This month's date, unless a payment was already made this month.
      const { y, m } = parts(asOf);
      const at = (ym: YM) => iso(ym.year, ym.month, Math.min(d.payDay!, daysInMonth(ym.year, ym.month)));
      const paidThisMonth = pays.some((p) => p.date <= asOf && p.date.slice(0, 7) === asOf.slice(0, 7));
      const startedThisMonth = d.startDate.slice(0, 7) === asOf.slice(0, 7) && d.startDate >= at({ month: m, year: y });
      nextPayment = at(paidThisMonth || startedThisMonth ? shiftYM({ month: m, year: y }, 1) : { month: m, year: y });
    } else nextPayment = d.dueDate;
  }
  return { ...st, ...d, payoff: po, clearsOn: po && po !== 'never' && po.months > 0 ? addMonths(asOf, po.months) : null, nextPayment };
}
export const debtsAt = (s: Snapshot, asOf: ISODate) => s.debts.filter((d) => d.startDate <= asOf).map((d) => debtView(s, d, asOf));

export const goalSaved = (s: Snapshot, goalId: number, asOf: ISODate) => sum(s.goalEntries.filter((e) => e.goalId === goalId && e.date <= asOf).map((e) => e.amount));

// ── Net worth ─────────────────────────────────────────────────────────────
export interface NetWorth { cash: number | null; investments: number; savings: number; owedToMe: number; iOwe: number; total: number }
export function netWorthAt(s: Snapshot, asOf: ISODate, flows?: Flow[]): NetWorth {
  const cash = cashAt(s, asOf, flows);
  const investments = sum(holdingsAt(s, asOf).map((h) => h.value));
  const savings = sum(s.goals.map((g) => goalSaved(s, g.id, asOf)));
  const ds = debtsAt(s, asOf);
  const owedToMe = sum(ds.filter((d) => d.direction === 'owed').map((d) => d.balance));
  const iOwe = sum(ds.filter((d) => d.direction === 'owe').map((d) => d.balance));
  return { cash, investments, savings, owedToMe, iOwe, total: r2((cash ?? 0) + investments + savings + owedToMe - iOwe) };
}
/** Month-end net worth from the first typed cash balance on, so the line never jumps just because cash was added. */
export function netWorthHistory(s: Snapshot, months = 12, now = today()): { date: ISODate; total: number }[] {
  const start = s.checkpoints[0]?.date;
  if (!start) return [];
  const flows = cashFlows(s), cur = currentYMOf(now);
  const out: { date: ISODate; total: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const end = monthEnd(shiftYM(cur, -i)), at = end > now ? now : end;
    if (at >= start) out.push({ date: at, total: netWorthAt(s, at, flows).total });
  }
  return out;
}
const currentYMOf = (d: ISODate): YM => ({ month: parts(d).m, year: parts(d).y });

// ── Plan ──────────────────────────────────────────────────────────────────
export const planFor = (s: Snapshot, ym: YM): Plan | undefined => s.plans.find((p) => p.month === ym.month && p.year === ym.year);
/** The plan to carry forward: the latest one before this month. */
export const previousPlan = (s: Snapshot, ym: YM): Plan | undefined => [...s.plans].reverse().find((p) => ymKey(p) < ymKey(ym));
export const sharesOf = (s: Snapshot, plan: Plan) => s.planShares.filter((x) => x.planId === plan.id);
export function allocationFor(s: Snapshot, ym: YM): Allocation | null {
  const p = planFor(s, ym);
  return p ? allocate(p.salary, sharesOf(s, p)) : null;
}
const investNet = (ts: TradeRow[]) => sum(ts.filter((t) => t.type !== 'dividend').map((t) => -tradeCash(t)));

export interface Totals { income: number; dividends: number; spending: number; debtPaid: number; saved: number; invested: number; left: number; borrowed: number; lent: number; repaidToMe: number }
export function totalsFor(s: Snapshot, p: Period): Totals {
  const t = <R extends { date: ISODate }>(rs: R[]) => rs.filter((r) => inPeriod(r.date, p));
  const owe = new Set(s.debts.filter((d) => d.direction === 'owe').map((d) => d.id));
  const pays = t(s.debtPayments), trades = t(s.trades).filter((x) => !x.legacy);
  const started = s.debts.filter((d) => d.cashMoved && inPeriod(d.startDate, p));
  const income = sum(t(s.income).map((r) => r.amount)), spending = sum(t(s.expenses).map((r) => r.amount));
  const dividends = sum(trades.filter((x) => x.type === 'dividend').map((x) => x.price));
  const debtPaid = sum(pays.filter((x) => owe.has(x.debtId)).map((x) => x.amount));
  const saved = sum(t(s.goalEntries).map((x) => x.amount)), invested = investNet(trades);
  return {
    income, dividends, spending, debtPaid, saved, invested, left: r2(income + dividends - spending - debtPaid - saved - invested),
    borrowed: sum(started.filter((d) => d.direction === 'owe').map((d) => d.principal)),
    lent: sum(started.filter((d) => d.direction === 'owed').map((d) => d.principal)),
    repaidToMe: sum(pays.filter((x) => !owe.has(x.debtId)).map((x) => x.amount)),
  };
}
export interface BucketLine { id: number; name: string; kind: string; slot: number; planned: number; actual: number }
export function bucketLines(s: Snapshot, p: Period): BucketLine[] {
  const tot = totalsFor(s, p);
  const of = new Map(s.categories.map((c) => [c.id, c.bucketId]));
  const spent: Record<number, number> = {};
  for (const e of s.expenses) if (inPeriod(e.date, p)) { const b = of.get(e.categoryId) ?? 1; spent[b] = (spent[b] ?? 0) + e.amount; }
  const plans = s.plans.filter((x) => x.year === p.year && (p.month === null || x.month === p.month)).map((x) => allocate(x.salary, sharesOf(s, x)));
  return s.buckets.map((b) => ({
    id: b.id, name: b.name, kind: b.kind, slot: b.slot, planned: sum(plans.map((a) => a.amounts[b.id] ?? 0)),
    actual: r2(b.kind === 'spend' ? spent[b.id] ?? 0 : b.kind === 'debt' ? tot.debtPaid : b.kind === 'save' ? tot.saved : tot.invested),
  }));
}
/** What can still be spent this month: the plan's spending buckets less spending so far. Without a plan, income less everything already used. */
export function leftToSpend(s: Snapshot, ym: YM): { amount: number; of: number; planned: boolean } {
  const lines = bucketLines(s, ym).filter((b) => b.kind === 'spend');
  const spent = sum(lines.map((b) => b.actual));
  if (planFor(s, ym)) { const of = sum(lines.map((b) => b.planned)); return { amount: r2(of - spent), of, planned: true }; }
  const t = totalsFor(s, ym);
  return { amount: t.left, of: r2(t.income + t.dividends), planned: false };
}

// ── Backup ────────────────────────────────────────────────────────────────
/** Whether to ask for a backup, and how old the last one is (null: never made). `snooze` is the date the question may return. */
export function backupDue(s: Snapshot, lastBackup: ISODate | null, snooze: ISODate | null, now = today()): { days: number | null } | null {
  const records = [s.income, s.expenses, s.plans, s.holdings, s.goals, s.debts, s.checkpoints, s.recurring];
  if (!records.some((r) => r.length) || (snooze && now < snooze)) return null;
  const days = lastBackup ? daysBetween(lastBackup, now) : null;
  return days === null || days > 14 ? { days } : null;
}

// ── Coming up ─────────────────────────────────────────────────────────────
export interface Upcoming { key: string; title: string; detail: string; amount: number; date: ISODate; kind: 'in' | 'out'; href: string }
export function upcoming(s: Snapshot, now = today()): Upcoming[] {
  return [
    ...s.recurring.filter((r) => r.active).map((r): Upcoming => ({ key: `r${r.id}`, title: r.title, detail: r.type === 'income' ? 'Expected income' : 'Regular payment', amount: r.amount, date: r.nextDueDate, kind: r.type === 'income' ? 'in' : 'out', href: `/recurring/${r.id}` })),
    ...debtsAt(s, now).filter((d) => d.nextPayment).map((d): Upcoming => ({ key: `d${d.id}`, title: d.name, detail: d.direction === 'owe' ? 'Debt repayment' : 'Owed to you', amount: d.payment > 0 ? Math.min(d.payment, d.balance) : d.balance, date: d.nextPayment!, kind: d.direction === 'owe' ? 'out' : 'in', href: `/debt/${d.id}` })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
export const activeYears = (s: Snapshot): number[] => {
  const ys = new Set([currentYM().year, ...s.income.map((r) => r.year), ...s.expenses.map((r) => r.year), ...s.trades.filter((t) => !t.legacy).map((t) => parts(t.date).y), ...s.plans.map((p) => p.year)]);
  return [...ys].sort((a, b) => b - a);
};
