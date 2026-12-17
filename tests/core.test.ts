import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocate } from '../lib/core/allocation';
import { addMonths, dueLabel, nextDue, shiftYM } from '../lib/core/dates';
import { debtState, payoff, simulate } from '../lib/core/debts';
import { checkTrades, position, type Trade, type TradeType } from '../lib/core/holdings';
import { formatTyping, money, moneyShort, parseAmount, pct } from '../lib/core/money';

const T = (id: number, type: TradeType, quantity: number, price: number, date: string, fees = 0, legacy = false): Trade => ({ id, type, quantity, price, date, fees, legacy });

test('money: formatting and parsing', () => {
  assert.equal(money(1234567.5), '₦1,234,567.50');
  assert.equal(money(-500), '-₦500');
  assert.equal(money(0.1 + 0.2), '₦0.30');
  assert.equal(money(250, '₦', { sign: true }), '+₦250');
  assert.equal(moneyShort(1_250_000), '₦1.3m');
  assert.equal(moneyShort(999_999), '₦1m');
  assert.equal(parseAmount('₦1,250.50'), 1250.5);
  assert.equal(parseAmount('12.5.1'), null);
  assert.equal(parseAmount('-40'), null);
  assert.equal(parseAmount(''), null);
  assert.equal(formatTyping('1234567.555'), '1,234,567.55');
  assert.equal(formatTyping('007'), '7');
  assert.deepEqual([pct(2.5, 2), pct(10, 2), pct(33.333), pct(100), pct(0)], ['2.5%', '10%', '33.3%', '100%', '0%']);
});

test('dates: month ends clamp and never drift', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-01-31', 2), '2026-03-31');
  const feb = nextDue('2026-01-31', 'monthly', 31);
  assert.equal(feb, '2026-02-28');
  assert.equal(nextDue(feb, 'monthly', 31), '2026-03-31');
  assert.equal(nextDue('2024-02-29', 'yearly', 29), '2025-02-28');
  assert.deepEqual(shiftYM({ month: 1, year: 2026 }, -1), { month: 12, year: 2025 });
  assert.equal(dueLabel('2026-12-16', '2026-12-17'), '1 day late');
});

test('allocation: fixed first, percentages share the rest', () => {
  const a = allocate(500_000, [
    { bucketId: 1, mode: 'fixed', value: 200_000 }, { bucketId: 2, mode: 'percent', value: 10 }, { bucketId: 3, mode: 'percent', value: 50 }]);
  assert.equal(a.remainder, 300_000);
  assert.deepEqual(a.amounts, { 1: 200_000, 2: 30_000, 3: 150_000 });
  assert.equal(a.left, 120_000);
});
test('allocation: thirds that add to 100% leave exactly zero', () => {
  const a = allocate(100_000.01, [{ bucketId: 1, mode: 'percent', value: 33.33 }, { bucketId: 2, mode: 'percent', value: 33.33 }, { bucketId: 3, mode: 'percent', value: 33.34 }]);
  assert.equal(a.left, 0);
});
test('allocation: salary below the fixed amounts shows the shortfall, no negative shares', () => {
  const a = allocate(100_000, [{ bucketId: 1, mode: 'fixed', value: 150_000 }, { bucketId: 2, mode: 'percent', value: 20 }]);
  assert.equal(a.amounts[2], 0);
  assert.equal(a.left, -50_000);
});

test('stocks: average cost includes fees, selling keeps it, gains are realised', () => {
  const p = position('stock', [T(1, 'buy', 100, 10, '2026-01-05', 50), T(2, 'buy', 100, 20, '2026-02-05', 50), T(3, 'sell', 50, 30, '2026-03-05', 20), T(4, 'dividend', 1, 500, '2026-03-10')],
    [{ date: '2026-03-31', value: 25 }]);
  assert.equal(p.units, 150);
  assert.equal(p.avgCost, 15.5);
  assert.equal(p.realised, 705); // 50*30 - 20 - 50*15.5
  assert.equal(p.value, 3750);
  assert.equal(p.unrealised, 1425);
  assert.equal(p.totalReturn, 2630);
});
test('stocks: as-of date ignores later trades and prices; legacy trades never count', () => {
  const t = [T(1, 'opening', 10, 5, '2026-01-01'), T(2, 'buy', 99, 1, '2026-01-02', 0, true), T(3, 'buy', 10, 7, '2026-05-01')];
  const p = position('stock', t, [{ date: '2026-06-01', value: 100 }], '2026-02-28');
  assert.equal(p.units, 10);
  assert.equal(p.value, 50);
});
test('stocks: cannot sell more than held on that day, even if bought later', () => {
  assert.equal(checkTrades('stock', [T(1, 'buy', 10, 5, '2026-01-01'), T(2, 'sell', 10, 6, '2026-01-01')]), null);
  assert.match(checkTrades('stock', [T(1, 'sell', 5, 5, '2026-01-01'), T(2, 'buy', 5, 5, '2026-02-01')])!, /only 0 were held/);
});
test('funds: deposits after a typed value add to it; growth is not a deposit', () => {
  const t = [T(1, 'deposit', 1, 100_000, '2026-01-10'), T(2, 'deposit', 1, 50_000, '2026-03-10'), T(3, 'withdraw', 1, 20_000, '2026-04-01')];
  const p = position('fund', t, [{ date: '2026-02-28', value: 110_000 }]);
  assert.equal(p.value, 140_000);
  assert.equal(p.invested, 130_000);
  assert.equal(p.totalReturn, 10_000);
  assert.equal(position('fund', t, []).totalReturn, 0);
  // value typed on the same day as a deposit already includes it
  assert.equal(position('fund', t, [{ date: '2026-03-10', value: 165_000 }]).value, 145_000);
});

test('debts: one-time charge', () => {
  const s = debtState({ principal: 100_000, interest: 'once', rate: 10, startDate: '2026-01-31' }, [{ date: '2026-02-28', amount: 60_000 }], '2026-06-01');
  assert.deepEqual(s, { balance: 50_000, paid: 60_000, charged: 10_000, cleared: false });
});
test('debts: monthly interest lands on the anniversary, before that day\'s payment', () => {
  const d = { principal: 100_000, interest: 'monthly' as const, rate: 5, startDate: '2026-01-31' };
  assert.equal(debtState(d, [], '2026-02-27').balance, 100_000);
  assert.equal(debtState(d, [], '2026-02-28').balance, 105_000);
  assert.equal(debtState(d, [{ date: '2026-02-28', amount: 55_000 }], '2026-03-31').balance, 52_500);
  assert.equal(debtState(d, [{ date: '2026-02-27', amount: 100_000 }], '2026-12-31').cleared, true);
});
test('debts: payoff, including a payment that never clears it', () => {
  assert.equal(payoff(100_000, 5, 5_000), 'never');
  assert.equal(payoff(100_000, 5, 0), null);
  assert.deepEqual(payoff(100_000, 0, 30_000), { months: 4, interest: 0 });
  assert.deepEqual(payoff(1000, 10, 600), { months: 2, interest: 150 });
});
test('debts: highest-interest-first never costs more; freed payments roll over', () => {
  const ds = [{ id: 1, name: 'Coop', balance: 50_000, monthlyRate: 0, payment: 10_000 }, { id: 2, name: 'Loan app', balance: 200_000, monthlyRate: 8, payment: 25_000 }];
  const s = simulate(ds, 10_000, 'smallest'), h = simulate(ds, 10_000, 'interest');
  assert.ok(s !== 'never' && h !== 'never');
  assert.ok(h.interest < s.interest);
  assert.equal(s.order[0].name, 'Coop');
  assert.equal(simulate([{ ...ds[1], payment: 10_000 }], 0, 'interest'), 'never');
});
