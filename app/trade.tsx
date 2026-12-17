import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AmountField, Button, DateField, Field, Notice, Page, TopBar, Txt } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { today } from '@/lib/core/dates';
import type { TradeType } from '@/lib/core/holdings';
import { money, parseAmount, r2, toInput } from '@/lib/core/money';
import { changeTrade, remove } from '@/lib/db/repo';
import { TRADE_LABEL } from '@/lib/reports/build';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function TradeScreen() {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ holding: string; type?: TradeType; id?: string }>();
  const h = s.holdings.find((x) => x.id === Number(p.holding));
  const row = p.id ? s.trades.find((x) => x.id === Number(p.id)) : undefined;
  const type = row?.type ?? p.type ?? 'buy';
  const units = h?.assetType === 'stock' && type !== 'dividend';
  const [qty, setQty] = useState(row && units ? toInput(row.quantity, 4) : ''), [price, setPrice] = useState(toInput(row?.price, 4)), [fees, setFees] = useState(toInput(row?.fees));
  const [date, setDate] = useState(row?.date ?? today()), [notes, setNotes] = useState(row?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  if (!h) return null;
  const q = units ? parseAmount(qty) ?? 0 : 1, pr = parseAmount(price) ?? 0, f = parseAmount(fees) ?? 0;
  const total = r2(type === 'sell' ? q * pr - f : q * pr + f);

  async function save() {
    if (!h) return;
    if (!(q > 0) || !(pr > 0)) return setError(units ? 'Enter the number of units and the price.' : 'Enter an amount above zero.');
    const why = await write((db) => changeTrade(db, h, { id: row?.id, data: { type, quantity: q, price: pr, fees: units ? f : 0, date, notes: notes.trim() || null } }));
    if (why) return setError(why);
    router.back();
  }
  async function del() {
    if (!row || !h) return;
    if (!(await ask('Delete this entry?', 'This cannot be undone.', 'Delete', true))) return;
    if (row.legacy) await write((db) => remove(db, 'investment_transactions', row.id));
    else {
      const why = await write((db) => changeTrade(db, h, { id: row.id }));
      if (why) return tell('This entry is needed', `${why} Delete or change the later sale first.`);
    }
    router.back();
  }
  return (
    <Page keyboard top={<TopBar title={`${TRADE_LABEL[type]}${row ? '' : `: ${h.stockName}`}`} />} footer={row?.legacy ? null : <>{error ? <Notice tone="bad">{error}</Notice> : null}<Button label={row ? 'Save changes' : `Record ${TRADE_LABEL[type].toLowerCase()}`} onPress={save} /></>}>
      {row?.legacy ? <Notice>This was logged in version 1, where trades did not change your holding. It is kept for your records and is already part of your opening holding.</Notice> : null}
      {units ? <AmountField plain label="Units" decimals={4} value={qty} onChange={(x) => { setQty(x); setError(null); }} autoFocus={!row} /> : null}
      <AmountField label={units ? 'Price per unit' : 'Amount'} decimals={units ? 4 : 2} value={price} onChange={(x) => { setPrice(x); setError(null); }} autoFocus={!row && !units} />
      {units && type !== 'opening' ? <AmountField label="Fees (optional)" hint="Broker commission, NGX and SEC charges, stamp duty" value={fees} onChange={setFees} /> : null}
      <DateField label="Date" value={date} onChange={(d) => { setDate(d); setError(null); }} />
      <Field label="Note (optional)" value={notes} onChangeText={setNotes} />
      {units && type !== 'opening' && q > 0 && pr > 0 ? <View><Txt tone="muted">{type === 'sell' ? 'You receive' : 'You pay'}</Txt><Txt v="title">{money(total, currency)}</Txt></View> : null}
      {row ? <Button label="Delete" kind="danger" onPress={del} /> : null}
    </Page>
  );
}
