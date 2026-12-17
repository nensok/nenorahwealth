import { dateLabel, monthLabel, monthShort, today, type ISODate } from '../core/dates';
import { bucketLines, debtsAt, goalSaved, holdingsAt, inPeriod, netWorthAt, periodEnd, planFor, totalsFor, type BucketLine, type DebtView, type HoldingView, type NetWorth, type Period, type Totals } from '../core/derive';
import { tradeCash } from '../core/holdings';
import { r2, sum } from '../core/money';
import type { Snapshot } from '../db/types';

export interface Report {
  title: string;
  fileName: string;
  period: Period;
  /** Balances are as of this day: the end of the period, or today if it is still running. */
  asOf: ISODate;
  running: boolean;
  totals: Totals;
  /** Share of income (and dividends) saved, invested or used to clear debt. */
  keptPct: number | null;
  planned: number;
  buckets: BucketLine[];
  months: ({ month: number; label: string } & Totals)[];
  categories: { name: string; color: string; spent: number; limit: number | null; share: number }[];
  income: { date: ISODate; source: string; notes: string; amount: number }[];
  expenses: { date: ISODate; description: string; category: string; amount: number }[];
  netWorth: NetWorth;
  holdings: HoldingView[];
  trades: { date: ISODate; holding: string; type: string; units: number | null; price: number | null; fees: number; cash: number }[];
  debts: DebtView[];
  repayments: { date: ISODate; name: string; direction: 'owe' | 'owed'; amount: number; notes: string }[];
  goals: { name: string; target: number; saved: number; targetDate: ISODate | null }[];
  empty: boolean;
}

export const TRADE_LABEL: Record<string, string> = { opening: 'Opening holding', buy: 'Buy', sell: 'Sell', dividend: 'Dividend', deposit: 'Deposit', withdraw: 'Withdrawal' };

export function buildReport(s: Snapshot, period: Period, now: ISODate = today()): Report {
  const end = periodEnd(period), running = end > now, asOf = running ? now : end;
  const isYear = period.month === null;
  const label = isYear ? String(period.year) : monthLabel({ month: period.month!, year: period.year });
  const totals = totalsFor(s, period);
  const inn = r2(totals.income + totals.dividends);
  const byDate = <R extends { date: ISODate }>(rs: R[]) => rs.filter((r) => inPeriod(r.date, period)).sort((a, b) => a.date.localeCompare(b.date));

  const catName = new Map(s.categories.map((c) => [c.id, c.name]));
  const limits = s.limits.filter((l) => l.year === period.year && (isYear || l.month === period.month));
  const categories = s.categories.map((c) => {
    const spent = sum(s.expenses.filter((e) => e.categoryId === c.id && inPeriod(e.date, period)).map((e) => e.amount));
    const ls = limits.filter((l) => l.categoryId === c.id);
    // A year's limit only means something when every month with spending had one.
    const covered = !isYear || s.expenses.every((e) => e.categoryId !== c.id || e.year !== period.year || ls.some((l) => l.month === e.month));
    return { name: c.name, color: c.color, spent, limit: ls.length && covered ? sum(ls.map((l) => l.amount)) : null, share: totals.spending > 0 ? (spent / totals.spending) * 100 : 0 };
  }).filter((c) => c.spent > 0 || c.limit).sort((a, b) => b.spent - a.spent);

  const hName = new Map(s.holdings.map((h) => [h.id, h]));
  const dName = new Map(s.debts.map((d) => [d.id, d]));
  const buckets = bucketLines(s, period).filter((b) => b.planned || b.actual);
  const holdings = holdingsAt(s, asOf).filter((h) => h.value || h.invested || h.realised || h.dividends);
  const debts = debtsAt(s, asOf).filter((d) => !d.cleared || s.debtPayments.some((p) => p.debtId === d.id && inPeriod(p.date, period)));
  const goals = s.goals.map((g) => ({ name: g.name, target: g.target, saved: goalSaved(s, g.id, asOf), targetDate: g.targetDate }));
  const income = byDate(s.income).map((r) => ({ date: r.date, source: r.source, notes: r.notes ?? '', amount: r.amount }));
  const expenses = byDate(s.expenses).map((r) => ({ date: r.date, description: r.description, category: catName.get(r.categoryId) ?? 'Uncategorised', amount: r.amount }));
  const trades = byDate(s.trades).filter((t) => !t.legacy).map((t) => {
    const unit = t.type === 'buy' || t.type === 'sell' || (t.type === 'opening' && hName.get(t.investmentId)?.assetType === 'stock');
    return { date: t.date, holding: hName.get(t.investmentId)?.stockName ?? '', type: TRADE_LABEL[t.type], units: unit ? t.quantity : null, price: unit ? t.price : null, fees: t.fees, cash: tradeCash(t) };
  });
  const repayments = byDate(s.debtPayments).map((p) => ({ date: p.date, name: dName.get(p.debtId)?.name ?? '', direction: dName.get(p.debtId)?.direction ?? ('owe' as const), amount: p.amount, notes: p.notes ?? '' }));

  return {
    title: label, fileName: isYear ? `NoraWealth ${period.year}` : `NoraWealth ${period.year}-${String(period.month).padStart(2, '0')} ${monthShort(period.month!)}`,
    period, asOf, running, totals,
    keptPct: inn > 0 ? ((totals.saved + totals.invested + totals.debtPaid) / inn) * 100 : null,
    planned: isYear ? sum(s.plans.filter((p) => p.year === period.year).map((p) => p.salary)) : planFor(s, { month: period.month!, year: period.year })?.salary ?? 0,
    buckets, categories, income, expenses, netWorth: netWorthAt(s, asOf), holdings, trades, debts, repayments, goals,
    months: isYear ? Array.from({ length: 12 }, (_, i) => ({ month: i + 1, label: monthShort(i + 1), ...totalsFor(s, { year: period.year, month: i + 1 }) })) : [],
    empty: !income.length && !expenses.length && !trades.length && !repayments.length && !buckets.length && !totals.saved,
  };
}
export const asOfLabel = (r: Report) => `${r.running ? 'So far, as of' : 'As of'} ${dateLabel(r.asOf)}`;
