import { dateLabel, type ISODate } from './dates';
import { r2 } from './money';

export type TradeType = 'opening' | 'buy' | 'sell' | 'dividend' | 'deposit' | 'withdraw';
export interface Trade {
  id: number;
  type: TradeType;
  /** Units for stocks; 1 for money-only entries. */
  quantity: number;
  /** Price per unit for stocks; the amount for money-only entries. */
  price: number;
  fees: number;
  date: ISODate;
  /** Logged in 1.x, where trades never changed the holding. Shown, not counted. */
  legacy: boolean;
}
/** Stock: price per unit. Fund: total value of the holding. */
export interface PricePoint { date: ISODate; value: number }
export type AssetType = 'stock' | 'fund';

export interface Position {
  units: number;
  avgCost: number;
  /** Money still tied up: cost of units held, or fund deposits less withdrawals. */
  invested: number;
  price: number | null;
  value: number;
  unrealised: number;
  realised: number;
  dividends: number;
  /** Everything gained or lost so far, dividends included. */
  totalReturn: number;
  /** Total return over all money ever put in. */
  returnPct: number | null;
  priceDate: ISODate | null;
}

const ORDER: Record<TradeType, number> = { opening: 0, deposit: 1, buy: 1, dividend: 2, withdraw: 3, sell: 3 };
const EPS = 1e-9;
export const sortTrades = <T extends Trade>(ts: T[]) =>
  [...ts].sort((a, b) => a.date.localeCompare(b.date) || ORDER[a.type] - ORDER[b.type] || a.id - b.id);

/** Returns a plain-language problem, or null when the history adds up. */
export function checkTrades(asset: AssetType, trades: Trade[]): string | null {
  if (asset === 'fund') return null; // withdrawals may exceed deposits once the fund has grown
  let units = 0;
  for (const t of sortTrades(trades.filter((x) => !x.legacy))) {
    if (t.type === 'buy' || t.type === 'opening') units += t.quantity;
    if (t.type === 'sell') {
      if (t.quantity > units + EPS) {
        const held = Number(units.toFixed(4));
        return `That would sell ${t.quantity} units on ${dateLabel(t.date)}, when only ${held} ${held === 1 ? 'was' : 'were'} held.`;
      }
      units -= t.quantity;
    }
  }
  return null;
}

export function position(asset: AssetType, all: Trade[], prices: PricePoint[], asOf?: ISODate): Position {
  const trades = sortTrades(all.filter((t) => !t.legacy && (!asOf || t.date <= asOf)));
  const last = prices.filter((p) => !asOf || p.date <= asOf).reduce<PricePoint | null>((a, p) => (!a || p.date >= a.date ? p : a), null);
  let dividends = 0;

  if (asset === 'fund') {
    let inn = 0, out = 0, value = 0;
    let applied = false;
    const applyMark = () => { if (last && !applied) { value = last.value; applied = true; } };
    for (const t of trades) {
      // A typed-in value already includes everything up to and including its own day.
      if (last && t.date > last.date) applyMark();
      if (t.type === 'deposit' || t.type === 'opening') { inn += t.price; value += t.price; }
      if (t.type === 'withdraw') { out += t.price; value -= t.price; }
      if (t.type === 'dividend') dividends += t.price;
    }
    applyMark();
    value = Math.max(0, value);
    const totalReturn = r2(value + out + dividends - inn);
    return {
      units: 0, avgCost: 0, invested: r2(inn - out), price: null, value: r2(value),
      unrealised: r2(value + out - inn), realised: 0, dividends: r2(dividends), totalReturn,
      returnPct: inn > 0 ? (totalReturn / inn) * 100 : null, priceDate: last?.date ?? null,
    };
  }

  let units = 0, cost = 0, realised = 0, putIn = 0;
  for (const t of trades) {
    if (t.type === 'buy' || t.type === 'opening') {
      const c = t.quantity * t.price + t.fees;
      units += t.quantity; cost += c; putIn += c;
    } else if (t.type === 'sell') {
      const avg = units > 0 ? cost / units : 0;
      realised += t.quantity * t.price - t.fees - avg * t.quantity;
      units -= t.quantity; cost -= avg * t.quantity;
      if (units < EPS) { units = 0; cost = 0; }
    } else if (t.type === 'dividend') dividends += t.price;
  }
  const avgCost = units > 0 ? cost / units : 0;
  const lastTrade = [...trades].reverse().find((t) => t.type === 'buy' || t.type === 'sell' || t.type === 'opening');
  const price = last?.value ?? lastTrade?.price ?? null;
  const value = units * (price ?? 0);
  const unrealised = value - cost;
  const totalReturn = r2(unrealised + realised + dividends);
  return {
    units, avgCost, invested: r2(cost), price, value: r2(value), unrealised: r2(unrealised), realised: r2(realised),
    dividends: r2(dividends), totalReturn, returnPct: putIn > 0 ? (totalReturn / putIn) * 100 : null, priceDate: last?.date ?? null,
  };
}

/** Cash effect of one trade: negative when money leaves your pocket. */
export function tradeCash(t: Trade): number {
  if (t.legacy || t.type === 'opening') return 0;
  if (t.type === 'buy') return -r2(t.quantity * t.price + t.fees);
  if (t.type === 'sell') return r2(t.quantity * t.price - t.fees);
  return t.type === 'deposit' ? -r2(t.price) : r2(t.price);
}
