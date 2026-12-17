import { router } from 'expo-router';
import { useState } from 'react';
import { AmountField, Button, DateField, Empty, Page, TopBar, Txt } from '@/components/ui';
import { dateLabel, today } from '@/lib/core/dates';
import { holdingsAt } from '@/lib/core/derive';
import { money, parseAmount } from '@/lib/core/money';
import { setPrice } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function Prices() {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const [date, setDate] = useState(today());
  const [v, setV] = useState<Record<number, string>>({});
  const list = holdingsAt(s, today()).filter((h) => h.value > 0 || h.units > 0 || h.invested > 0);
  const filled = Object.entries(v).map(([id, x]) => [Number(id), parseAmount(x)] as const).filter((x): x is readonly [number, number] => x[1] !== null);
  async function save() {
    await write(async (db) => { for (const [id, n] of filled) await setPrice(db, id, date, n); });
    router.back();
  }
  return (
    <Page keyboard top={<TopBar title="Update prices and values" />} footer={<Button label={filled.length ? `Save ${filled.length} ${filled.length === 1 ? 'update' : 'updates'}` : 'Save'} onPress={save} disabled={!filled.length} />}>
      <Txt tone="muted">Fill in the ones you have checked. The rest stay as they are.</Txt>
      <DateField label="As of" value={date} onChange={setDate} />
      {list.length ? list.map((h) => <AmountField key={h.id} label={h.stockName} decimals={h.assetType === 'stock' ? 4 : 2} value={v[h.id] ?? ''} onChange={(x) => setV({ ...v, [h.id]: x })}
        hint={`${h.assetType === 'stock' ? 'Price per unit' : 'Total value of the fund'}. Last: ${money(h.assetType === 'stock' ? h.price ?? 0 : h.value, currency)}${h.priceDate ? ` on ${dateLabel(h.priceDate)}` : ''}`} />) : <Empty title="Nothing to update" body="Add an investment first." />}
    </Page>
  );
}
