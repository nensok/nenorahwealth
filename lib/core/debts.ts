import { addMonths, type ISODate } from './dates';
import { r2, sum } from './money';

export type InterestKind = 'none' | 'once' | 'monthly';
export interface DebtTerms {
  principal: number;
  interest: InterestKind;
  /** once: % of the amount, added on day one. monthly: % per month on what is still owed. */
  rate: number;
  startDate: ISODate;
}
export interface Repayment { date: ISODate; amount: number }
export interface DebtState { balance: number; paid: number; /** Interest added so far. */ charged: number; cleared: boolean }

const MAX_MONTHS = 600;

/** Balance at the end of `asOf`. Monthly interest lands on each monthly anniversary, before a payment made that day. */
export function debtState(d: DebtTerms, payments: Repayment[], asOf: ISODate): DebtState {
  if (asOf < d.startDate) return { balance: 0, paid: 0, charged: 0, cleared: false };
  let balance = d.principal, charged = 0, paid = 0;
  if (d.interest === 'once') { charged = r2((d.principal * d.rate) / 100); balance += charged; }
  const pays = payments.filter((p) => p.date <= asOf).sort((a, b) => a.date.localeCompare(b.date));
  let i = 0;
  const payUntil = (before: ISODate | null) => {
    while (i < pays.length && (before === null || pays[i].date < before)) {
      balance = r2(balance - pays[i].amount); paid += pays[i].amount; i++;
    }
  };
  if (d.interest === 'monthly') {
    for (let n = 1; ; n++) {
      const at = addMonths(d.startDate, n);
      if (at > asOf) break;
      payUntil(at);
      if (balance > 0) { const add = r2((balance * d.rate) / 100); charged += add; balance = r2(balance + add); }
    }
  }
  payUntil(null);
  return { balance: Math.max(0, r2(balance)), paid: r2(paid), charged: r2(charged), cleared: balance <= 0.004 };
}

export type Payoff = { months: number; interest: number } | 'never' | null;
/** null: no monthly amount given. 'never': the amount does not even cover the interest. */
export function payoff(balance: number, monthlyRate: number, payment: number): Payoff {
  if (balance <= 0) return { months: 0, interest: 0 };
  if (!(payment > 0)) return null;
  let interest = 0;
  for (let m = 1; m <= MAX_MONTHS; m++) {
    const add = r2((balance * monthlyRate) / 100);
    if (add >= payment) return 'never';
    interest += add;
    balance = r2(balance + add - payment);
    if (balance <= 0) return { months: m, interest: r2(interest) };
  }
  return 'never';
}

export interface StrategyDebt { id: number; name: string; balance: number; monthlyRate: number; payment: number }
export type Strategy = 'smallest' | 'interest';
export interface StrategyResult { months: number; interest: number; order: { id: number; name: string; month: number }[] }

/**
 * Pay every debt its usual amount, and send everything else (the extra, plus payments freed by cleared debts)
 * to one target: the smallest balance, or the highest rate.
 */
export function simulate(debts: StrategyDebt[], extra: number, strategy: Strategy): StrategyResult | 'never' {
  const live = debts.filter((d) => d.balance > 0).map((d) => ({ ...d }));
  const pool = sum(live.map((d) => d.payment)) + extra;
  const order: StrategyResult['order'] = [];
  let interest = 0;
  for (let m = 1; m <= MAX_MONTHS; m++) {
    const open = live.filter((d) => d.balance > 0);
    if (!open.length) return { months: m - 1, interest: r2(interest), order };
    for (const d of open) { const add = r2((d.balance * d.monthlyRate) / 100); interest += add; d.balance = r2(d.balance + add); }
    let cash = pool;
    for (const d of open) { const p = Math.min(d.payment, d.balance, cash); d.balance = r2(d.balance - p); cash = r2(cash - p); }
    const rank = [...open].sort((a, b) =>
      strategy === 'smallest' ? a.balance - b.balance || b.monthlyRate - a.monthlyRate : b.monthlyRate - a.monthlyRate || a.balance - b.balance);
    for (const d of rank) { const p = Math.min(cash, d.balance); d.balance = r2(d.balance - p); cash = r2(cash - p); }
    for (const d of rank) if (d.balance <= 0 && !order.some((o) => o.id === d.id)) order.push({ id: d.id, name: d.name, month: m });
  }
  return live.some((d) => d.balance > 0) ? 'never' : { months: MAX_MONTHS, interest: r2(interest), order };
}
