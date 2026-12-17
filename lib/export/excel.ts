import XLSX from 'xlsx-js-style';
import { dateLabel, parts } from '../core/dates';
import { asOfLabel, type Report } from '../reports/build';

type Cell = string | number | null | { f: string; v: number } | { date: string };
interface Col { head: string; width: number; kind?: 'money' | 'units' | 'pct' | 'text' }
const GREEN = '0F4D3A', LINE = 'D5E0D9', FONT = 'Calibri';
const letter = (i: number) => XLSX.utils.encode_col(i);

/** Builds the workbook. Totals are live formulas, so the file still adds up if a row is edited. */
export function buildWorkbook(r: Report, currency: string): Uint8Array {
  const moneyFmt = `"${currency.replace(/"/g, '')}"#,##0.00;[Red]-"${currency.replace(/"/g, '')}"#,##0.00`;
  const fmt = { money: moneyFmt, units: '#,##0.####', pct: '0.0%', text: undefined };
  const wb = XLSX.utils.book_new();
  wb.Props = { Title: `NoraWealth ${r.title}`, Author: 'NoraWealth' };

  function sheet(name: string, title: string, cols: Col[], rows: Cell[][], opts: { total?: number[]; boldRows?: number[]; noHead?: boolean } = {}) {
    const ws: XLSX.WorkSheet = {};
    const put = (R: number, C: number, v: Cell, s: object, z?: string) => {
      if (v === null || v === '') return;
      const ref = XLSX.utils.encode_cell({ r: R, c: C });
      if (typeof v === 'string') ws[ref] = { t: 's', v, s };
      else if (typeof v === 'number') ws[ref] = { t: 'n', v, z, s };
      else if ('date' in v) { const { y, m, d } = parts(v.date); ws[ref] = { t: 'n', v: Math.round(Date.UTC(y, m - 1, d) / 86400000) + 25569, z: 'd mmm yyyy', s: { ...s, alignment: { horizontal: 'left' } } }; }
      else ws[ref] = { t: 'n', v: v.v, f: v.f, z, s };
    };
    put(0, 0, title, { font: { name: FONT, bold: true, sz: 16, color: { rgb: GREEN } } });
    put(1, 0, `NoraWealth. ${asOfLabel(r)}`, { font: { name: FONT, sz: 10, color: { rgb: '56675E' } } });
    const HEAD = 3, FIRST = opts.noHead ? HEAD : HEAD + 1;
    if (!opts.noHead) cols.forEach((c, i) => put(HEAD, i, c.head, { font: { name: FONT, bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: GREEN } }, alignment: { horizontal: c.kind && c.kind !== 'text' ? 'right' : 'left', vertical: 'center', wrapText: true } }));
    const edge = { border: { bottom: { style: 'thin', color: { rgb: LINE } } } };
    rows.forEach((row, i) => row.forEach((v, c) => put(FIRST + i, c, v, { font: { name: FONT, bold: opts.boldRows?.includes(i) }, ...edge }, fmt[cols[c].kind ?? 'text'])));
    let end = FIRST + rows.length;
    if (opts.total && rows.length) {
      const s = { font: { name: FONT, bold: true }, border: { top: { style: 'medium', color: { rgb: GREEN } } } };
      put(end, 0, 'Total', s);
      for (const c of opts.total) {
        const v = rows.reduce((a, row) => { const x = row[c]; return a + (typeof x === 'number' ? x : x && typeof x === 'object' && 'v' in x ? x.v : 0); }, 0);
        put(end, c, { f: `SUM(${letter(c)}${FIRST + 1}:${letter(c)}${end})`, v }, s, fmt[cols[c].kind ?? 'money']);
      }
      end++;
    }
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(end - 1, HEAD), c: cols.length - 1 } });
    ws['!cols'] = cols.map((c) => ({ wch: c.width }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  }

  const t = r.totals, n = r.netWorth;
  const summary: Cell[][] = [];
  const bold: number[] = [];
  const line = (label: string, v: Cell, strong = false) => { if (strong) bold.push(summary.length); summary.push([label, v]); return 3 + summary.length; };
  const head = (label: string) => { if (summary.length) summary.push([null, null]); bold.push(summary.length); summary.push([label, null]); };
  head('Money in and out');
  const i1 = line('Income', t.income);
  const i2 = line('Dividends', t.dividends);
  const o1 = line('Spending', t.spending); line('Debt repayments', t.debtPaid); line('Put into savings goals', t.saved);
  const o4 = line('Invested (buys less sales)', t.invested);
  line('Left over', { f: `B${i1}+B${i2}-SUM(B${o1}:B${o4})`, v: t.left }, true);
  if (t.borrowed || t.lent || t.repaidToMe) { head('Other cash movements'); if (t.borrowed) line('Borrowed', t.borrowed); if (t.lent) line('Lent out', t.lent); if (t.repaidToMe) line('Repaid to you', t.repaidToMe); }
  head(`Net worth, ${dateLabel(r.asOf)}`);
  const w1 = line(n.cash === null ? 'Cash (no balance entered)' : 'Cash', n.cash ?? 0); line('Investments', n.investments); line('Savings goals', n.savings);
  const w4 = line('Owed to you', n.owedToMe);
  const w5 = line('You owe', -n.iOwe);
  line('Net worth', { f: `SUM(B${w1}:B${w5})`, v: n.total }, true);
  void w4;
  sheet('Summary', r.title, [{ head: '', width: 34 }, { head: '', width: 20, kind: 'money' }], summary, { boldRows: bold, noHead: true });

  const M = (head: string, width = 17): Col => ({ head, width, kind: 'money' });
  if (r.months.length) sheet('By month', `${r.title} by month`, [{ head: 'Month', width: 12 }, M('Income'), M('Dividends'), M('Spending'), M('Debt repaid'), M('Saved'), M('Invested'), M('Left over')],
    r.months.map((m, i) => { const R = 5 + i; return [m.label, m.income, m.dividends, m.spending, m.debtPaid, m.saved, m.invested, { f: `B${R}+C${R}-SUM(D${R}:G${R})`, v: m.left }]; }), { total: [1, 2, 3, 4, 5, 6, 7] });
  if (r.buckets.length) sheet('Plan', `Salary plan, ${r.title}`, [{ head: 'Bucket', width: 22 }, M('Planned'), M('Actual'), M('Difference')],
    r.buckets.map((b, i) => [b.name, b.planned, b.actual, { f: `B${5 + i}-C${5 + i}`, v: b.planned - b.actual }]), { total: [1, 2, 3] });
  if (r.categories.length) sheet('Categories', `Spending by category, ${r.title}`, [{ head: 'Category', width: 24 }, M('Spent'), M('Limit'), { head: 'Share of spending', width: 14, kind: 'pct' }], r.categories.map((c) => [c.name, c.spent, c.limit, c.share / 100]), { total: [1] });
  if (r.income.length) sheet('Income', `Income, ${r.title}`, [{ head: 'Date', width: 14 }, { head: 'From', width: 28 }, { head: 'Note', width: 30 }, M('Amount')], r.income.map((x) => [{ date: x.date }, x.source, x.notes, x.amount]), { total: [3] });
  if (r.expenses.length) sheet('Expenses', `Expenses, ${r.title}`, [{ head: 'Date', width: 14 }, { head: 'What for', width: 32 }, { head: 'Category', width: 20 }, M('Amount')], r.expenses.map((x) => [{ date: x.date }, x.description, x.category, x.amount]), { total: [3] });
  if (r.holdings.length) sheet('Investments', `Investments, ${dateLabel(r.asOf)}`, [{ head: 'Name', width: 28 }, { head: 'Type', width: 13 }, { head: 'Units', width: 12, kind: 'units' }, M('Average cost'), M('Price'), M('Cost'), M('Value'), M('Realised gain'), M('Dividends'), M('Total gain')],
    r.holdings.map((h) => [h.stockName, h.assetType === 'stock' ? 'Stock' : 'Mutual fund', h.assetType === 'stock' ? h.units : null, h.assetType === 'stock' ? h.avgCost : null, h.assetType === 'stock' ? h.price : null, h.invested, h.value, h.realised, h.dividends, h.totalReturn]), { total: [5, 6, 7, 8, 9] });
  if (r.trades.length) sheet('Investment activity', `Investment activity, ${r.title}`, [{ head: 'Date', width: 14 }, { head: 'Investment', width: 28 }, { head: 'Type', width: 16 }, { head: 'Units', width: 12, kind: 'units' }, M('Price'), M('Fees'), M('Cash in or out')], r.trades.map((x) => [{ date: x.date }, x.holding, x.type, x.units, x.price, x.fees, x.cash]), { total: [5, 6] });
  if (r.debts.length) sheet('Debts', `Debts, ${dateLabel(r.asOf)}`, [{ head: 'Name', width: 26 }, { head: 'Direction', width: 14 }, { head: 'Started', width: 14 }, M('Amount'), M('Interest added'), M('Paid'), M('Balance')], r.debts.map((d) => [d.name, d.direction === 'owe' ? 'You owe' : 'Owed to you', { date: d.startDate }, d.principal, d.charged, d.paid, d.balance]));
  if (r.repayments.length) sheet('Debt payments', `Debt payments, ${r.title}`, [{ head: 'Date', width: 14 }, { head: 'Debt', width: 26 }, { head: 'Direction', width: 16 }, { head: 'Note', width: 26 }, M('Amount')], r.repayments.map((x) => [{ date: x.date }, x.name, x.direction === 'owe' ? 'You paid' : 'Paid to you', x.notes, x.amount]));
  if (r.goals.length) sheet('Savings goals', `Savings goals, ${dateLabel(r.asOf)}`, [{ head: 'Goal', width: 28 }, M('Saved'), M('Target'), { head: 'Needed by', width: 14 }], r.goals.map((g) => [g.name, g.saved, g.target, g.targetDate ? { date: g.targetDate } : null]), { total: [1, 2] });

  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
