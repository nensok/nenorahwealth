import { themes } from '../app/theme';
import { dateLabel } from '../core/dates';
import { money, pct } from '../core/money';
import { asOfLabel, type Report } from '../reports/build';

const t = themes.light;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function band(parts: { value: number; color: string }[]): string {
  const list = parts.filter((p) => p.value > 0), total = list.reduce((a, p) => a + p.value, 0);
  if (!total) return '';
  const W = 700, H = 26, gap = 4, s = 7, room = W - gap * (list.length - 1);
  let x = 0;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;margin:10px 0 12px">${list.map((p, i) => {
    const x0 = x, x1 = x + (p.value / total) * room, l = i ? s : 0, r = i < list.length - 1 ? s : 0;
    x = x1 + gap;
    return `<polygon fill="${p.color}" points="${x0 - l},0 ${x1 - r},0 ${x1 + r},${H} ${x0 + l},${H}"/>`;
  }).join('')}</svg>`;
}

export function buildHtml(r: Report, currency: string): string {
  const m = (n: number, sign = false) => esc(money(n, currency, { sign }));
  type C = string | { n: string; tone?: 'good' | 'bad' };
  const cell = (c: C, tag = 'td') => (typeof c === 'string' ? `<${tag}>${esc(c)}</${tag}>` : `<${tag} class="n ${c.tone ?? ''}">${c.n}</${tag}>`);
  const num = (n: number, sign = false, color = false): C => ({ n: m(n, sign), tone: color && n ? (n > 0 ? 'good' : 'bad') : undefined });
  const h = (s: string): C => ({ n: esc(s) });
  const table = (title: string, head: C[], rows: C[][], total?: C[]) => rows.length ? `<section><h2>${esc(title)}</h2><table><thead><tr>${head.map((c) => cell(c, 'th')).join('')}</tr></thead><tbody>${rows.map((x) => `<tr>${x.map((c) => cell(c)).join('')}</tr>`).join('')}${total ? `<tr class="total">${total.map((c) => cell(c)).join('')}</tr>` : ''}</tbody></table></section>` : '';
  const x = r.totals, n = r.netWorth;
  const flows: [string, number][] = [['Income', x.income], ...(x.dividends ? [['Dividends', x.dividends] as [string, number]] : []), ['Spending', -x.spending], ['Debt repayments', -x.debtPaid], ['Savings goals', -x.saved], ['Investments', -x.invested]];
  const other: [string, number][] = ([['Borrowed', x.borrowed], ['Lent out', -x.lent], ['Repaid to you', x.repaidToMe]] as [string, number][]).filter(([, v]) => v);
  const list = (rows: [string, number | null][], total: [string, number]) => `<table class="plain">${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="n">${b === null ? 'Not entered' : m(b)}</td></tr>`).join('')}<tr class="total"><td>${total[0]}</td><td class="n">${m(total[1])}</td></tr></table>`;
  const planned = r.buckets.filter((b) => b.planned > 0);
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(r.fileName)}</title><style>
@page{size:A4;margin:16mm 14mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:13px/1.45 Roboto,'Noto Sans','Segoe UI',system-ui,sans-serif;color:${t.ink};font-variant-numeric:tabular-nums}
header{display:flex;align-items:center;gap:14px;background:${t.panel};color:${t.onPanel};padding:18px 20px;margin-bottom:22px}
header h1{font-size:25px;line-height:1.2;margin:0}header p{margin:2px 0 0;color:${t.onPanelMuted}}
h2{font-size:16px;margin:0 0 8px;break-after:avoid}section{margin:0 0 24px}
.two{display:flex;gap:32px}.two>section{flex:1}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}
th{text-align:left;font-weight:600;color:${t.muted};padding:6px 8px 6px 0;border-bottom:2px solid ${t.panel};vertical-align:bottom}
td{padding:6px 8px 6px 0;border-bottom:1px solid ${t.line};vertical-align:top}
.n{text-align:right;white-space:nowrap;padding-right:0;padding-left:10px}.good{color:${t.good}}.bad{color:${t.bad}}
.total td{font-weight:700;border-bottom:0;border-top:2px solid ${t.panel}}
.key{display:flex;flex-wrap:wrap;gap:4px 18px;margin-bottom:8px}.key i{display:inline-block;width:10px;height:10px;margin-right:6px}
footer{color:${t.muted};font-size:12px}</style></head><body>
<header><svg width="46" height="46" viewBox="0 0 100 100"><path fill="${t.onPanel}" d="M10 4H33L53.4 37H10ZM67 4H90V37H67ZM10 63H33V96H10ZM46.6 63H90V96H67Z"/><path fill="${t.gold}" d="M0 43H38.4L47 57H0ZM44.4 43H100V57H53Z"/></svg><div><h1>${esc(r.title)}</h1><p>NoraWealth ${r.period.month === null ? 'yearly' : 'monthly'} summary. ${esc(asOfLabel(r))}</p></div></header>
<div class="two"><section><h2>Money in and out</h2>${list(flows, ['Left over', x.left])}${other.length ? `<table class="plain" style="margin-top:8px">${other.map(([a, b]) => `<tr><td>${a}</td><td class="n">${m(b)}</td></tr>`).join('')}</table>` : ''}</section>
<section><h2>Net worth</h2>${list([['Cash', n.cash], ['Investments', n.investments], ['Savings goals', n.savings], ['Owed to you', n.owedToMe], ['You owe', -n.iOwe]], ['Net worth', n.total])}</section></div>
${r.buckets.length ? `<section><h2>Salary plan</h2>${planned.length ? `${band(planned.map((b) => ({ value: b.planned, color: t.slots[b.slot % 8] })))}<div class="key">${planned.map((b) => `<span><i style="background:${t.slots[b.slot % 8]}"></i>${esc(b.name)}</span>`).join('')}</div>` : ''}<table><thead><tr><th>Bucket</th><th class="n">Planned</th><th class="n">Actual</th><th class="n">Difference</th></tr></thead><tbody>${r.buckets.map((b) => `<tr>${cell(b.name)}${cell(num(b.planned))}${cell(num(b.actual))}${cell(num(b.planned - b.actual))}</tr>`).join('')}</tbody></table></section>` : ''}
${table('Month by month', ['Month', h('In'), h('Spending'), h('Debt'), h('Saved'), h('Invested'), h('Left over')], r.months.map((a) => [a.label, num(a.income + a.dividends), num(a.spending), num(a.debtPaid), num(a.saved), num(a.invested), num(a.left)]), ['Total', num(x.income + x.dividends), num(x.spending), num(x.debtPaid), num(x.saved), num(x.invested), num(x.left)])}
${table('Spending by category', ['Category', h('Spent'), h('Limit'), h('Share')], r.categories.map((c) => [c.name, { n: m(c.spent), tone: c.limit && c.spent > c.limit ? 'bad' : undefined }, h(c.limit ? money(c.limit, currency) : 'None'), h(pct(c.share))]), ['Total', num(x.spending), '', ''])}
${table('Investments', ['Name', h('Units'), h('Average cost'), h('Price'), h('Value'), h('Total gain')], r.holdings.map((a) => [a.stockName, h(a.assetType === 'stock' ? String(Number(a.units.toFixed(4))) : ''), a.assetType === 'stock' ? num(a.avgCost) : '', a.assetType === 'stock' ? num(a.price ?? 0) : '', num(a.value), num(a.totalReturn, true, true)]), ['Total', '', '', '', num(sum(r.holdings.map((a) => a.value))), num(sum(r.holdings.map((a) => a.totalReturn)), true, true)])}
${table('Investment activity', ['Date', 'Investment', 'Type', h('Units'), h('Cash in or out')], r.trades.map((a) => [dateLabel(a.date), a.holding, a.type, h(a.units === null ? '' : String(Number(a.units.toFixed(4)))), num(a.cash, true)]))}
${table('Debts', ['Name', 'Direction', h('Amount'), h('Interest'), h('Paid'), h('Balance')], r.debts.map((d) => [d.name, d.direction === 'owe' ? 'You owe' : 'Owed to you', num(d.principal), num(d.charged), num(d.paid), num(d.balance)]))}
${table('Debt payments', ['Date', 'Debt', 'Direction', h('Amount')], r.repayments.map((d) => [dateLabel(d.date), d.name, d.direction === 'owe' ? 'You paid' : 'Paid to you', num(d.amount)]))}
${table('Savings goals', ['Goal', h('Saved'), h('Target')], r.goals.map((g) => [g.name, num(g.saved), num(g.target)]))}
${table('Income', ['Date', 'From', 'Note', h('Amount')], r.income.map((a) => [dateLabel(a.date), a.source, a.notes, num(a.amount)]), ['Total', '', '', num(x.income)])}
${table('Expenses', ['Date', 'What for', 'Category', h('Amount')], r.expenses.map((a) => [dateLabel(a.date), a.description, a.category, num(a.amount)]), ['Total', '', '', num(x.spending)])}
<footer>Made on this phone by NoraWealth. Investment prices are the ones you entered.</footer></body></html>`;
}
