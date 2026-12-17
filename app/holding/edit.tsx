import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Page, Segmented, TopBar } from '@/components/ui';
import type { AssetType } from '@/lib/core/holdings';
import { addHolding, update } from '@/lib/db/repo';
import { useApp, useSnap } from '@/stores/app';

export default function HoldingEdit() {
  const s = useSnap(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ id?: string; type?: AssetType }>();
  const h = p.id ? s.holdings.find((x) => x.id === Number(p.id)) : undefined;
  const [assetType, setType] = useState<AssetType>(h?.assetType ?? p.type ?? 'stock');
  const [name, setName] = useState(h?.stockName ?? ''), [ticker, setTicker] = useState(h?.ticker ?? ''), [notes, setNotes] = useState(h?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  async function save() {
    if (!name.trim()) return setError('Enter a name.');
    const d = { stockName: name.trim(), ticker: assetType === 'stock' ? ticker.trim().toUpperCase() || null : null, notes: notes.trim() || null };
    if (h) { await write((db) => update(db, 'investments', h.id, d)); return router.back(); }
    const id = await write((db) => addHolding(db, { ...d, assetType }));
    router.replace(`/holding/${id}`);
    router.push(`/trade?holding=${id}&type=${assetType === 'stock' ? 'buy' : 'deposit'}`);
  }
  return (
    <Page keyboard top={<TopBar title={h ? 'Edit details' : 'Add an investment'} />} footer={<Button label={h ? 'Save changes' : assetType === 'stock' ? 'Next: record a buy' : 'Next: record a deposit'} onPress={save} />}>
      {h ? null : <Segmented<AssetType> value={assetType} onChange={setType} options={[{ value: 'stock', label: 'Stock' }, { value: 'fund', label: 'Mutual fund' }]} />}
      <Field label={assetType === 'stock' ? 'Company' : 'Fund name'} value={name} onChangeText={(x) => { setName(x); setError(null); }} error={error} placeholder={assetType === 'stock' ? 'For example, Zenith Bank' : 'For example, Money market fund'} autoFocus={!h} />
      {assetType === 'stock' ? <Field label="Ticker (optional)" value={ticker} onChangeText={setTicker} autoCapitalize="characters" placeholder="ZENITHBANK" /> : null}
      <Field label="Note (optional)" value={notes} onChangeText={setNotes} placeholder="For example, the broker or app you use" />
    </Page>
  );
}
