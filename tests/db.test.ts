import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backupDue, cashAt, debtsAt, holdingsAt, leftToSpend, netWorthAt, netWorthHistory, totalsFor, upcoming } from '../lib/core/derive';
import { runMigrations } from '../lib/db/migrations';
import { addHolding, changeTrade, deleteCategory, getSettings, insert, loadSnapshot, mergeOlder, nextOn, recordDue, saveExpense, saveIncome, savePlan, saveSettings, saveSetup, setLimit, setPrice, setRecurringActive } from '../lib/db/repo';
import { DEFAULT_CATEGORIES } from '../lib/db/default-categories';
import * as v from '../lib/db/schema';
import { buildReport } from '../lib/reports/build';
import { openNodeDb } from './node-db';

/** A phone as version 1.x left it (schema 7), built from the same frozen statements. */
async function v1Phone() {
  const db = openNodeDb();
  for (const sql of [v.SQL_SCHEMA_VERSION, v.SQL_SETTINGS, v.SQL_CATEGORIES, v.SQL_INCOME, v.SQL_EXPENSES, v.SQL_INVESTMENTS, v.SQL_BUDGETS, v.SQL_RECURRING, v.SQL_INVESTMENT_TRANSACTIONS, ...v.SQL_INDEXES]) db.raw.exec(sql);
  db.raw.exec(`INSERT INTO schema_version (version) VALUES (7); INSERT INTO settings (id, user_name, onboarding_done) VALUES (1, 'Nen', 1)`);
  for (const c of DEFAULT_CATEGORIES) await db.runAsync('INSERT INTO categories (name, color, icon, is_default) VALUES (?, ?, ?, 1)', [c.name, c.color, c.icon]);
  db.raw.exec(`
    INSERT INTO income (amount, source, month, year, created_at) VALUES (400000,'Salary',4,2026,'2026-04-10 09:00:00'),(50000,'Side job',2,2026,'2026-04-10 09:00:00');
    INSERT INTO expenses (amount, category_id, description, date, month, year) VALUES (500,2,'Bus','2026-04-11',4,2026),(500,2,'Bus','2026-04-11',4,2026),(20000,6,'Wedding','2026-04-12',4,2026);
    INSERT INTO investments (stock_name, ticker, quantity, buy_price, current_price, created_at, updated_at) VALUES ('Zenith Bank','ZENITHBANK',100,40,55,'2026-04-01 10:00:00','2026-04-20 10:00:00');
    INSERT INTO investment_transactions (investment_id, type, quantity, price, date) VALUES (1,'buy',100,40,'2026-04-01');
    INSERT INTO budgets (category_id, amount, month, year) VALUES (1,60000,4,2026);
    INSERT INTO recurring_transactions (type, amount, title, category_id, frequency, next_due_date) VALUES ('expense',15000,'Data',4,'monthly','2026-05-31');`);
  return db;
}
async function fresh() { const db = openNodeDb(); await runMigrations(db); return db; }

test('upgrade keeps every 1.x record and figure', async () => {
  const db = await v1Phone();
  await runMigrations(db);
  await runMigrations(db); // second launch is a no-op
  const s = await loadSnapshot(db);
  assert.equal(s.income.length, 2); assert.equal(s.expenses.length, 3); assert.equal(s.limits.length, 1);
  assert.deepEqual(s.income.map((i) => i.date).sort(), ['2026-02-01', '2026-04-10']);
  const [h] = holdingsAt(s, '2026-12-01');
  assert.equal(h.units, 100); assert.equal(h.avgCost, 40); assert.equal(h.value, 5500);
  assert.equal(s.trades.filter((t) => t.legacy).length, 1);
  assert.equal(s.recurring[0].anchorDay, 31);
  assert.equal(s.categories.find((c) => c.name === 'Gift')!.bucketId, 2);
  assert.equal(s.categories.find((c) => c.name === 'Family')!.bucketId, 3);
});
test('upgrade that fails leaves the old data untouched', async () => {
  const db = await v1Phone();
  db.raw.exec('CREATE TABLE goals (x)'); // force a clash half way through
  await assert.rejects(runMigrations(db));
  assert.equal((await db.getFirstAsync<{ version: number }>('SELECT version FROM schema_version'))!.version, 7);
  assert.ok(!(await db.getAllAsync<{ name: string }>('PRAGMA table_info(income)')).some((c) => c.name === 'date'));
});
test('data from a newer app version is refused', async () => {
  const db = await fresh();
  db.raw.exec('UPDATE schema_version SET version = 99');
  await assert.rejects(runMigrations(db), /newer version/);
});

test('cash follows everything recorded after the balance was typed', async () => {
  const db = await fresh();
  await saveExpense(db, null, { amount: 9999, description: 'before', categoryId: 1, date: '2026-01-05' });
  assert.equal(cashAt(await loadSnapshot(db), '2026-01-10'), null);
  await db.runAsync("INSERT INTO cash_checkpoints (date, amount, created_at) VALUES ('2026-01-10', 100000, '2026-01-10 12:00:00')");
  await db.runAsync("INSERT INTO expenses (amount, category_id, description, date, month, year, created_at) VALUES (700,1,'earlier same day','2026-01-10',1,2026,'2026-01-10 08:00:00'),(300,1,'later same day','2026-01-10',1,2026,'2026-01-10 18:00:00')");
  await saveIncome(db, null, { amount: 50000, source: 'Salary', date: '2026-01-25', notes: null });
  const g = await insert(db, 'goals', { name: 'Rent', target: 1 });
  await insert(db, 'goal_entries', { goalId: g, amount: 10000, date: '2026-01-26' });
  const owe = await insert(db, 'debts', { direction: 'owe', name: 'Coop', principal: 20000, startDate: '2026-01-27', cashMoved: true });
  await insert(db, 'debt_payments', { debtId: owe, amount: 5000, date: '2026-02-01' });
  await insert(db, 'debts', { direction: 'owed', name: 'Friend', principal: 7000, startDate: '2026-02-02', cashMoved: true });
  const id = await addHolding(db, { stockName: 'GTCO', ticker: null, assetType: 'stock', notes: null });
  await changeTrade(db, { id, stockName: 'GTCO', ticker: null, assetType: 'stock', notes: null }, { data: { type: 'buy', quantity: 10, price: 100, fees: 20, date: '2026-02-03', notes: null } });
  const s = await loadSnapshot(db);
  assert.equal(cashAt(s, '2026-02-28'), 100000 - 300 + 50000 - 10000 + 20000 - 5000 - 7000 - 1020);
  const n = netWorthAt(s, '2026-02-28');
  // Moving money between pots changes nothing; only spending, income and the 20 fee do.
  assert.equal(n.total, 100000 - 300 + 50000 - 20);
  assert.equal(netWorthHistory(s, 12, '2026-02-28').length, 2);
});

test('plan vs actual, left to spend, and report totals agree', async () => {
  const db = await fresh();
  await savePlan(db, { month: 3, year: 2026, salary: 500000, shares: [{ bucketId: 1, mode: 'fixed', value: 200000 }, { bucketId: 2, mode: 'percent', value: 10 }, { bucketId: 5, mode: 'percent', value: 90 }] });
  await saveIncome(db, null, { amount: 500000, source: 'Salary', date: '2026-03-01', notes: null });
  await saveExpense(db, null, { amount: 80000, description: 'Food', categoryId: 1, date: '2026-03-31' });
  await saveExpense(db, null, { amount: 5, description: 'April', categoryId: 1, date: '2026-04-01' });
  const s = await loadSnapshot(db);
  assert.deepEqual(leftToSpend(s, { month: 3, year: 2026 }), { amount: 150000, of: 230000, planned: true });
  const r = buildReport(s, { year: 2026, month: 3 }, '2026-12-17');
  assert.equal(r.totals.left, 420000); assert.equal(r.asOf, '2026-03-31');
  assert.equal(r.buckets.find((b) => b.name === 'Savings')!.planned, 270000);
  const y = buildReport(s, { year: 2026, month: null }, '2026-12-17');
  assert.equal(y.totals.spending, 80005); assert.equal(y.asOf, '2026-12-17'); assert.ok(y.running);
  assert.equal(y.months.reduce((a, m) => a + m.spending, 0), y.totals.spending);
  // one month's limit is not held against a whole year of spending
  await setLimit(db, 1, 3, 2026, 50000);
  const s2 = await loadSnapshot(db);
  assert.equal(buildReport(s2, { year: 2026, month: 3 }).categories[0].limit, 50000);
  assert.equal(buildReport(s2, { year: 2026, month: null }).categories[0].limit, null);
  // saving a plan twice replaces it
  await savePlan(db, { month: 3, year: 2026, salary: 1, shares: [] });
  const again = await loadSnapshot(db);
  assert.equal(again.plans.length, 1); assert.equal(again.planShares.length, 0);
});

test('a buy that a later sale depends on cannot be removed', async () => {
  const db = await fresh();
  const id = await addHolding(db, { stockName: 'A', ticker: null, assetType: 'stock', notes: null });
  const h = { id, stockName: 'A', ticker: null, assetType: 'stock' as const, notes: null };
  const trade = (type: 'buy' | 'sell', quantity: number, date: string) => changeTrade(db, h, { data: { type, quantity, price: 10, fees: 0, date, notes: null } });
  assert.equal(await trade('buy', 10, '2026-01-01'), null);
  assert.equal(await trade('sell', 8, '2026-02-01'), null);
  const buy = (await loadSnapshot(db)).trades.find((t) => t.type === 'buy')!;
  assert.match((await changeTrade(db, h, { id: buy.id }))!, /only 0 were held/);
  assert.equal((await loadSnapshot(db)).trades.length, 2);
  assert.match((await trade('sell', 3, '2026-03-01'))!, /only 2 were held/);
});

test('recurring: records what is due once, keeps the 31st, pausing skips the gap', async () => {
  const db = await fresh();
  const id = await insert(db, 'recurring_transactions', { type: 'expense', amount: 100, title: 'Rent', categoryId: 1, frequency: 'monthly', nextDueDate: '2026-01-31', anchorDay: 31, active: true });
  assert.equal(await recordDue(db, '2026-04-01'), 3);
  assert.equal(await recordDue(db, '2026-04-01'), 0);
  let s = await loadSnapshot(db);
  assert.deepEqual(s.expenses.map((e) => e.date).sort(), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(s.recurring[0].nextDueDate, '2026-04-30');
  await setRecurringActive(db, s.recurring[0], false, '2026-04-02');
  assert.equal(await recordDue(db, '2026-08-01'), 0);
  s = await loadSnapshot(db);
  await setRecurringActive(db, s.recurring.find((r) => r.id === id)!, true, '2026-08-01');
  assert.equal((await loadSnapshot(db)).recurring[0].nextDueDate, '2026-08-31');
  assert.match((await deleteCategory(db, 1))!, /4 records use/);
});

test('debt repayment shows as due until a payment is made this month', async () => {
  const db = await fresh();
  const id = await insert(db, 'debts', { direction: 'owe', name: 'Bank', principal: 100000, interest: 'monthly', rate: 2, startDate: '2026-01-15', payment: 20000, payDay: 31, cashMoved: false });
  let s = await loadSnapshot(db);
  assert.equal(upcoming(s, '2026-02-10')[0].date, '2026-02-28');
  await insert(db, 'debt_payments', { debtId: id, amount: 20000, date: '2026-02-09' });
  s = await loadSnapshot(db);
  assert.equal(upcoming(s, '2026-02-10')[0].date, '2026-03-31');
  assert.equal(debtsAt(s, '2026-02-15')[0].balance, 81600);
});

test('older records merge once, keep genuine repeats, and arrive with recurring paused', async () => {
  const old = await v1Phone(); await runMigrations(old);
  const db = await fresh();
  await saveExpense(db, null, { amount: 500, description: 'Bus', categoryId: 2, date: '2026-04-11' });
  const plan = await mergeOlder(db, old, true);
  assert.deepEqual(plan, { income: 2, expenses: 2, investments: 1, total: 5 });
  assert.equal((await loadSnapshot(db)).income.length, 0); // counting changes nothing
  await mergeOlder(db, old, false);
  assert.equal((await mergeOlder(db, old, true)).total, 0);
  const s = await loadSnapshot(db);
  assert.equal(s.expenses.filter((e) => e.description === 'Bus').length, 2);
  assert.equal(holdingsAt(s, '2026-12-01')[0].value, 5500);
  assert.equal(s.recurring[0].active, false);
  assert.equal(s.categories.length, DEFAULT_CATEGORIES.length);
});

test('price typed twice on one day keeps the latest', async () => {
  const db = await fresh();
  const id = await addHolding(db, { stockName: 'Fund', ticker: null, assetType: 'fund', notes: null });
  await setPrice(db, id, '2026-01-01', 5); await setPrice(db, id, '2026-01-01', 9);
  assert.deepEqual((await loadSnapshot(db)).prices.map((p) => p.value), [9]);
});

test('guided setup writes everything once, and the typed cash already includes the salary', async () => {
  const db = await fresh();
  await saveSetup(db, {
    salary: 300000, payDay: 25, salaryReceived: true, shares: [{ bucketId: 1, mode: 'percent', value: 100 }], cash: 180000,
    debts: [{ direction: 'owe', name: 'Coop', amount: 90000, payment: 15000, payDay: 28 }],
    holdings: [{ assetType: 'stock', name: 'GTCO', units: 100, cost: 40, now: 55 }, { assetType: 'fund', name: 'Fund', units: 0, cost: 50000, now: 56000 }],
    bills: [{ title: 'Rent', amount: 20000, categoryId: 3, day: 31 }],
  }, '2026-02-26');
  const s = await loadSnapshot(db);
  assert.equal(s.income[0].date, '2026-02-25');
  const n = netWorthAt(s, '2026-02-26');
  assert.deepEqual([n.cash, n.investments, n.iOwe, n.total], [180000, 61500, 90000, 151500]);
  assert.deepEqual(holdingsAt(s, '2026-02-26').map((h) => h.totalReturn).sort(), [1500, 6000]);
  assert.deepEqual(upcoming(s, '2026-02-26').map((u) => [u.title, u.date]), [['Rent', '2026-02-28'], ['Coop', '2026-02-28'], ['Salary', '2026-03-25']]);
  assert.equal(nextOn(26, '2026-02-26'), '2026-03-26');
});
test('setup is skipped for people who already use the app', async () => {
  const old = await v1Phone(); await runMigrations(old);
  assert.equal((await old.getFirstAsync<{ setup_done: number }>('SELECT setup_done FROM settings'))!.setup_done, 1);
  assert.equal((await (await fresh()).getFirstAsync<{ setup_done: number }>('SELECT setup_done FROM settings'))!.setup_done, 0);
});

test('a phone on 2.0 (schema 9) gains the backup dates and keeps its settings', async () => {
  const db = await v1Phone();
  for (const sql of [...v.SQL_V8, ...v.SQL_V9]) db.raw.exec(sql);
  db.raw.exec('UPDATE schema_version SET version = 9');
  await runMigrations(db);
  const before = await getSettings(db);
  assert.deepEqual([before.userName, before.lastBackup, before.backupSnooze], ['Nen', null, null]);
  await saveSettings(db, { lastBackup: '2026-12-01', backupSnooze: '2026-12-20' });
  await saveSettings(db, { backupSnooze: null });
  const after = await getSettings(db);
  assert.deepEqual([after.lastBackup, after.backupSnooze], ['2026-12-01', null]);
});

test('a backup is asked for when there are records and none in the last 14 days', async () => {
  const db = await fresh();
  const now = '2026-12-17';
  assert.equal(backupDue(await loadSnapshot(db), null, null, now), null); // nothing to lose yet
  await saveExpense(db, null, { amount: 1, description: 'x', categoryId: 1, date: now });
  const s = await loadSnapshot(db);
  assert.deepEqual(backupDue(s, null, null, now), { days: null });
  assert.equal(backupDue(s, '2026-12-03', null, now), null); // 14 days old
  assert.deepEqual(backupDue(s, '2026-12-02', null, now), { days: 15 });
  assert.equal(backupDue(s, null, '2026-12-18', now), null); // put off
  assert.deepEqual(backupDue(s, null, '2026-12-17', now), { days: null }); // the wait is over
});

test('any kind of record counts as something to back up', async () => {
  const db = await fresh();
  await insert(db, 'cash_checkpoints', { date: '2026-12-01', amount: 10 });
  assert.ok(backupDue(await loadSnapshot(db), null, null, '2026-12-17'));
});
