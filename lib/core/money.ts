/** Round to kobo so float dust never reaches the screen or a comparison. */
export const r2 = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100;
export const sum = (ns: number[]) => r2(ns.reduce((a, b) => a + b, 0));

function group(intPart: string) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
/** Hand-rolled because Hermes' toLocaleString differs between Android versions. */
export function money(n: number, symbol = '₦', opts: { sign?: boolean; kobo?: boolean } = {}): string {
  const v = r2(n);
  const abs = Math.abs(v);
  const hasKobo = opts.kobo || abs % 1 !== 0;
  const [i, f] = abs.toFixed(hasKobo ? 2 : 0).split('.');
  const sign = v < 0 ? '-' : opts.sign && v > 0 ? '+' : '';
  return `${sign}${symbol}${group(i)}${f ? '.' + f : ''}`;
}
/** Short form for chart axes and tight spaces: ₦1.2m, ₦450k. */
export function moneyShort(n: number, symbol = '₦'): string {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  const f = (x: number) => (x >= 100 ? x.toFixed(0) : x.toFixed(1).replace(/\.0$/, ''));
  if (a >= 999_500_000) return `${s}${symbol}${f(a / 1e9)}bn`;
  if (a >= 999_500) return `${s}${symbol}${f(a / 1e6)}m`;
  if (a >= 1000) return `${s}${symbol}${f(a / 1e3)}k`;
  return `${s}${symbol}${Math.round(a)}`;
}
export const pct = (n: number, d = 1) => `${n.toFixed(d).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')}%`;

/** What the user typed -> number. Returns null for anything that isn't a plain amount. */
export function parseAmount(s: string): number | null {
  const c = s.replace(/[,\s]/g, '').replace(/^[^\d.-]+/, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(c)) return null;
  return Number(c);
}
/** Live grouping while typing: "1234567.5" -> "1,234,567.5" */
export function formatTyping(s: string, decimals = 2): string {
  const c = s.replace(/[^\d.]/g, '');
  const dot = c.indexOf('.');
  const i = (dot < 0 ? c : c.slice(0, dot)).replace(/^0+(?=\d)/, '');
  if (dot < 0) return group(i);
  return `${group(i || '0')}.${c.slice(dot + 1).replace(/\./g, '').slice(0, decimals)}`;
}
export const toInput = (n: number | null | undefined, decimals = 2) =>
  n == null || n === 0 ? '' : formatTyping(String(Number(n.toFixed(decimals))), decimals);
