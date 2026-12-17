import { daysInMonth, iso, nextDue, parts, today, type ISODate } from '../core/dates';
import { checkTrades } from '../core/holdings';
import type { ShareMode } from '../core/allocation';
import type * as T from './types';
import type { Db, Settings, Snapshot } from './types';

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const BOOLS = new Set(['isDefault', 'legacy', 'cashMoved', 'active', 'onboardingDone', 'reminders', 'olderRecordsDone', 'phoneUnlock', 'setupDone']);

function fromRow<R>(row: Record<string, unknown>): R {
  const o: Record<string, unknown> = {};
  for (const k in row) { const c = camel(k); o[c] = BOOLS.has(c) ? row[k] === 1 : row[k]; }
  return o as R;
}
type Val = string | number | boolean | null | undefined;
const bind = (v: Val) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

/** table in SQLite -> shape in the app */
interface Tables {
  categories: T.Category; income: T.Income; expenses: T.Expense; buckets: T.Bucket; plans: T.Plan; plan_shares: T.PlanShare; budgets: T.Limit;
  investments: T.Holding; investment_transactions: T.TradeRow; price_points: T.PriceRow; goals: T.Goal; goal_entries: T.GoalEntry; debts: T.Debt;
  debt_payments: T.DebtPayment; cash_checkpoints: T.Checkpoint; recurring_transactions: T.Recurring;
}
type Table = keyof Tables;
type Input<K extends Table> = Partial<Omit<Tables[K], 'id'>>;

export async function insert<K extends Table>(db: Db, table: K, data: Input<K>): Promise<number> {
  const keys = Object.keys(data).filter((k) => data[k as keyof Input<K>] !== undefined);
  const vals = keys.map((k) => bind(data[k as keyof Input<K>] as Val));
  const r = await db.runAsync(`INSERT INTO ${table} (${keys.map(snake).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, vals);
  return r.lastInsertRowId;
}
export async function update<K extends Table>(db: Db, table: K, id: number, data: Input<K>): Promise<void> {
  const keys = Object.keys(data);
  if (!keys.length) return;
  await db.runAsync(`UPDATE ${table} SET ${keys.map((k) => `${snake(k)} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => bind(data[k as keyof Input<K>] as Val)), id]);
}
export async function remove(db: Db, table: Table, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

export async function loadSnapshot(db: Db): Promise<Snapshot> {
  const all = async <R>(sql: string) => (await db.getAllAsync<Record<string, unknown>>(sql)).map((r) => fromRow<R>(r));
  return {
    categories: await all('SELECT * FROM categories ORDER BY is_default DESC, name'),
    income: await all('SELECT * FROM income ORDER BY date DESC, id DESC'),
    expenses: await all('SELECT * FROM expenses ORDER BY date DESC, id DESC'),
    buckets: await all('SELECT * FROM buckets ORDER BY sort, id'),
    plans: await all('SELECT * FROM plans ORDER BY year, month'),
    planShares: await all('SELECT * FROM plan_shares'),
    limits: await all('SELECT * FROM budgets'),
    holdings: await all('SELECT id, stock_name, ticker, asset_type, notes FROM investments ORDER BY stock_name'),
    trades: await all('SELECT * FROM investment_transactions ORDER BY date DESC, id DESC'),
    prices: await all('SELECT * FROM price_points ORDER BY date'),
    goals: await all('SELECT * FROM goals ORDER BY id'),
    goalEntries: await all('SELECT * FROM goal_entries ORDER BY date DESC, id DESC'),
    debts: await all('SELECT * FROM debts ORDER BY id'),
    debtPayments: await all('SELECT * FROM debt_payments ORDER BY date DESC, id DESC'),
    checkpoints: await all('SELECT * FROM cash_checkpoints ORDER BY date, id'),
    recurring: await all('SELECT * FROM recurring_transactions ORDER BY active DESC, next_due_date'),
  };
}

export async function getSettings(db: Db): Promise<Settings> {
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM settings WHERE id = 1');
  return fromRow<Settings>(row ?? { user_name: '', currency_symbol: '₦', onboarding_done: 0, theme: 'light', reminders: 0, older_records_done: 0, phone_unlock: 0, setup_done: 0, last_backup: null, backup_snooze: null });
}
export async function saveSettings(db: Db, data: Partial<Settings>): Promise<void> {
  const keys = Object.keys(data) as (keyof Settings)[];
  await db.runAsync(`UPDATE settings SET ${keys.map((k) => `${snake(k)} = ?`).join(', ')} WHERE id = 1`, keys.map((k) => bind(data[k])));
}

// ── Money in and out ──────────────────────────────────────────────────────
const dated = (date: ISODate) => ({ date, month: parts(date).m, year: parts(date).y });

export function saveIncome(db: Db, id: number | null, d: { amount: number; source: string; date: ISODate; notes: string | null }) {
  const row = { amount: d.amount, source: d.source, notes: d.notes, ...dated(d.date) };
  return id ? update(db, 'income', id, row) : insert(db, 'income', row);
}
export function saveExpense(db: Db, id: number | null, d: { amount: number; description: string; categoryId: number; date: ISODate }) {
  const row = { amount: d.amount, description: d.description, categoryId: d.categoryId, ...dated(d.date) };
  return id ? update(db, 'expenses', id, row) : insert(db, 'expenses', row);
}

export async function deleteCategory(db: Db, id: number): Promise<string | null> {
  const used = await db.getFirstAsync<{ n: number }>(
    'SELECT (SELECT COUNT(*) FROM expenses WHERE category_id = ?1) + (SELECT COUNT(*) FROM recurring_transactions WHERE category_id = ?1) AS n', [id]);
  if (used?.n) return `${used.n} ${used.n === 1 ? 'record uses' : 'records use'} this category. Move them to another category first.`;
  await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [id]);
  await remove(db, 'categories', id);
  return null;
}

// ── Plan ──────────────────────────────────────────────────────────────────
interface PlanInput { month: number; year: number; salary: number; shares: { bucketId: number; mode: ShareMode; value: number }[] }
async function writePlan(db: Db, p: PlanInput) {
  await db.runAsync('INSERT INTO plans (month, year, salary) VALUES (?, ?, ?) ON CONFLICT(month, year) DO UPDATE SET salary = excluded.salary', [p.month, p.year, p.salary]);
  const row = await db.getFirstAsync<{ id: number }>('SELECT id FROM plans WHERE month = ? AND year = ?', [p.month, p.year]);
  await db.runAsync('DELETE FROM plan_shares WHERE plan_id = ?', [row!.id]);
  for (const s of p.shares) await insert(db, 'plan_shares', { planId: row!.id, ...s });
}
export const savePlan = (db: Db, p: PlanInput) => db.withTransactionAsync(() => writePlan(db, p));
export async function setLimit(db: Db, categoryId: number, month: number, year: number, amount: number | null) {
  if (!amount) await db.runAsync('DELETE FROM budgets WHERE category_id = ? AND month = ? AND year = ?', [categoryId, month, year]);
  else await db.runAsync(
    'INSERT INTO budgets (category_id, amount, month, year) VALUES (?, ?, ?, ?) ON CONFLICT(category_id, month, year) DO UPDATE SET amount = excluded.amount',
    [categoryId, amount, month, year]);
}
export async function deleteBucket(db: Db, id: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE categories SET bucket_id = 1 WHERE bucket_id = ?', [id]);
    await db.runAsync('DELETE FROM plan_shares WHERE bucket_id = ?', [id]);
    await remove(db, 'buckets', id);
  });
}

// ── Investments ───────────────────────────────────────────────────────────
export async function addHolding(db: Db, d: { stockName: string; ticker: string | null; assetType: T.Holding['assetType']; notes: string | null }) {
  // quantity, buy_price and current_price are 1.x columns: required by the table, no longer read.
  const r = await db.runAsync('INSERT INTO investments (stock_name, ticker, asset_type, notes, quantity, buy_price, current_price) VALUES (?, ?, ?, ?, 0, 0, 0)',
    [d.stockName, d.ticker, d.assetType, d.notes]);
  return r.lastInsertRowId;
}
export async function setPrice(db: Db, investmentId: number, date: ISODate, value: number) {
  await db.runAsync('INSERT INTO price_points (investment_id, date, value) VALUES (?, ?, ?) ON CONFLICT(investment_id, date) DO UPDATE SET value = excluded.value', [investmentId, date, value]);
}
/** Saves, changes or deletes a trade only if the whole history still adds up. Returns the problem, or null. */
export async function changeTrade(db: Db, holding: T.Holding, change: { id?: number; data?: Omit<T.TradeRow, 'id' | 'createdAt' | 'legacy' | 'investmentId'> }): Promise<string | null> {
  const rows = (await db.getAllAsync<Record<string, unknown>>('SELECT * FROM investment_transactions WHERE investment_id = ?', [holding.id])).map((r) => fromRow<T.TradeRow>(r));
  const next = rows.filter((t) => t.id !== change.id);
  if (change.data) next.push({ ...change.data, id: change.id ?? Number.MAX_SAFE_INTEGER, investmentId: holding.id, legacy: false, createdAt: '' });
  const problem = checkTrades(holding.assetType, next);
  if (problem) return problem;
  if (!change.data) await remove(db, 'investment_transactions', change.id!);
  else if (change.id) await update(db, 'investment_transactions', change.id, change.data);
  else await insert(db, 'investment_transactions', { ...change.data, investmentId: holding.id });
  return null;
}
async function removeWithChildren(db: Db, parent: Table, id: number, children: [Table, string][]) {
  await db.withTransactionAsync(async () => {
    for (const [t, col] of children) await db.runAsync(`DELETE FROM ${t} WHERE ${col} = ?`, [id]);
    await remove(db, parent, id);
  });
}
export const deleteHolding = (db: Db, id: number) => removeWithChildren(db, 'investments', id, [['investment_transactions', 'investment_id'], ['price_points', 'investment_id']]);
export const deleteGoal = (db: Db, id: number) => removeWithChildren(db, 'goals', id, [['goal_entries', 'goal_id']]);
export const deleteDebt = (db: Db, id: number) => removeWithChildren(db, 'debts', id, [['debt_payments', 'debt_id']]);

// ── Recurring ─────────────────────────────────────────────────────────────
/** Records every active item that has fallen due, up to and including today. Safe to run on every launch. */
export async function recordDue(db: Db, now: ISODate = today()): Promise<number> {
  const due = (await db.getAllAsync<Record<string, unknown>>('SELECT * FROM recurring_transactions WHERE active = 1 AND next_due_date <= ?', [now])).map((r) => fromRow<T.Recurring>(r));
  if (!due.length) return 0;
  let n = 0;
  await db.withTransactionAsync(async () => {
    const first = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories ORDER BY is_default DESC, id LIMIT 1');
    for (const r of due) {
      let at = r.nextDueDate;
      while (at <= now) {
        if (r.type === 'income') await saveIncome(db, null, { amount: r.amount, source: r.title, date: at, notes: null });
        else await saveExpense(db, null, { amount: r.amount, description: r.title, categoryId: r.categoryId ?? first!.id, date: at });
        at = nextDue(at, r.frequency, r.anchorDay);
        n++;
      }
      await db.runAsync('UPDATE recurring_transactions SET next_due_date = ? WHERE id = ?', [at, r.id]);
    }
  });
  return n;
}
/** Switching an item back on starts from its next future date. Missed dates are not back-filled. */
export async function setRecurringActive(db: Db, r: T.Recurring, active: boolean, now: ISODate = today()) {
  let at = r.nextDueDate;
  if (active) while (at < now) at = nextDue(at, r.frequency, r.anchorDay);
  await update(db, 'recurring_transactions', r.id, { active, nextDueDate: at });
}

// ── Records from before 4 April 2026 (file nonorahwealth.db) ──────────────
export interface OlderRecords { income: number; expenses: number; investments: number; total: number }

/** Copies records that are not already here. `dryRun` only counts. `old` must already be at the current schema version. */
export async function mergeOlder(db: Db, old: Db, dryRun: boolean): Promise<OlderRecords> {
  const a = await loadSnapshot(db), b = await loadSnapshot(old);
  const counts: OlderRecords = { income: 0, expenses: 0, investments: 0, total: 0 };
  /** Items of `theirs` beyond the number of identical ones in `mine`, so two real ₦500 bus fares both survive. */
  function missing<R>(mine: R[], theirs: R[], key: (r: R) => string): R[] {
    const have = new Map<string, number>();
    for (const r of mine) have.set(key(r), (have.get(key(r)) ?? 0) + 1);
    return theirs.filter((r) => { const n = have.get(key(r)) ?? 0; if (n) have.set(key(r), n - 1); return !n; });
  }
  const nameOf = (cs: T.Category[]) => (id: number | null) => (cs.find((c) => c.id === id)?.name ?? '').toLowerCase();
  const an = nameOf(a.categories), bn = nameOf(b.categories);
  const mineE = a.expenses.map((e) => ({ ...e, cat: an(e.categoryId) })), theirsE = b.expenses.map((e) => ({ ...e, cat: bn(e.categoryId) }));
  const income = missing(a.income, b.income, (r) => [r.amount, r.source, r.year, r.month].join('|'));
  const expenses = missing(mineE, theirsE, (r) => [r.amount, r.description, r.date, r.cat].join('|'));
  const opening = (s: Snapshot) => s.holdings.map((h) => { const o = s.trades.find((t) => t.investmentId === h.id && t.type === 'opening'); return { ...h, key: [h.stockName.toLowerCase(), o?.quantity, o?.price].join('|') }; });
  const holdings = missing(opening(a), opening(b), (h) => h.key);
  const recurring = missing(a.recurring, b.recurring, (r) => [r.type, r.title, r.amount].join('|'));
  Object.assign(counts, { income: income.length, expenses: expenses.length, investments: holdings.length, total: income.length + expenses.length + holdings.length });
  if (dryRun) return counts;

  await db.withTransactionAsync(async () => {
    const ids = new Map<number, number>();
    for (const c of b.categories) {
      const same = a.categories.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
      ids.set(c.id, same ? same.id : await insert(db, 'categories', { name: c.name, color: c.color, icon: c.icon, isDefault: false, bucketId: c.bucketId }));
    }
    const cat = (id: number | null) => ids.get(id ?? -1) ?? a.categories[0].id;
    for (const { id: _, ...r } of income) await db.runAsync('INSERT INTO income (amount, source, month, year, date, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [r.amount, r.source, r.month, r.year, r.date, r.notes, r.createdAt]);
    for (const r of expenses) await db.runAsync('INSERT INTO expenses (amount, category_id, description, date, month, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [r.amount, cat(r.categoryId), r.description, r.date, r.month, r.year, r.createdAt]);
    for (const h of holdings) {
      const id = await addHolding(db, h);
      for (const { id: _i, investmentId: _h, ...t } of b.trades.filter((t) => t.investmentId === h.id)) await insert(db, 'investment_transactions', { ...t, investmentId: id });
      for (const p of b.prices.filter((p) => p.investmentId === h.id)) await setPrice(db, id, p.date, p.value);
    }
    for (const l of b.limits) await db.runAsync('INSERT OR IGNORE INTO budgets (category_id, amount, month, year) VALUES (?, ?, ?, ?)', [cat(l.categoryId), l.amount, l.month, l.year]);
    for (const { id: _, ...r } of recurring) await insert(db, 'recurring_transactions', { ...r, categoryId: r.categoryId ? cat(r.categoryId) : null, active: false });
  });
  return counts;
}


// ── Guided setup ──────────────────────────────────────────────────────────
export interface SetupDraft {
  salary: number; payDay: number | null; salaryReceived: boolean; shares: PlanInput['shares']; cash: number | null;
  debts: { direction: T.Debt['direction']; name: string; amount: number; payment: number; payDay: number | null }[];
  /** Stock: units, average cost and price now. Fund: money put in and value now. */
  holdings: { assetType: T.Holding['assetType']; name: string; units: number; cost: number; now: number }[];
  bills: { title: string; amount: number; categoryId: number; day: number }[];
}
/** The next time this day of the month comes round after `now`. */
export function nextOn(day: number, now: ISODate): ISODate {
  const { y, m } = parts(now);
  const here = iso(y, m, Math.min(day, daysInMonth(y, m)));
  return here > now ? here : nextDue(here, 'monthly', day);
}
/** Writes every answer from the guided setup at once, so stopping half way leaves nothing behind. */
export async function saveSetup(db: Db, d: SetupDraft, now: ISODate = today()): Promise<void> {
  await db.withTransactionAsync(async () => {
    const { y, m } = parts(now);
    if (d.salary > 0) {
      await writePlan(db, { month: m, year: y, salary: d.salary, shares: d.shares });
      if (d.salaryReceived) {
        const paid = d.payDay ? iso(y, m, Math.min(d.payDay, daysInMonth(y, m))) : now;
        await saveIncome(db, null, { amount: d.salary, source: 'Salary', date: paid < now ? paid : now, notes: null });
      }
      if (d.payDay) await insert(db, 'recurring_transactions', { type: 'income', amount: d.salary, title: 'Salary', frequency: 'monthly', nextDueDate: nextOn(d.payDay, now), anchorDay: d.payDay, active: true });
    }
    for (const b of d.bills) await insert(db, 'recurring_transactions', { type: 'expense', amount: b.amount, title: b.title, categoryId: b.categoryId, frequency: 'monthly', nextDueDate: nextOn(b.day, now), anchorDay: b.day, active: true });
    // What is owed today. The money itself moved long ago, so it does not touch the cash balance.
    for (const x of d.debts) await insert(db, 'debts', { direction: x.direction, name: x.name, principal: x.amount, startDate: now, payment: x.payment, payDay: x.payDay, cashMoved: false });
    for (const h of d.holdings) {
      const stock = h.assetType === 'stock';
      const id = await addHolding(db, { stockName: h.name, ticker: null, assetType: h.assetType, notes: null });
      await insert(db, 'investment_transactions', { investmentId: id, type: 'opening', quantity: stock ? h.units : 1, price: h.cost, date: now });
      await setPrice(db, id, now, h.now);
    }
    // Last, so the balance already includes a salary recorded above.
    if (d.cash !== null) await insert(db, 'cash_checkpoints', { date: now, amount: d.cash });
    await saveSettings(db, { setupDone: true });
  });
}
