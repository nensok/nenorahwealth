import { router } from 'expo-router';
import { useState } from 'react';
import { AmountField, Button, List, Page, Row, Section, TopBar, Txt } from '@/components/ui';
import { ask } from '@/lib/app/dialog';
import { dateLabel, today } from '@/lib/core/dates';
import { cashAt } from '@/lib/core/derive';
import { money, parseAmount, r2 } from '@/lib/core/money';
import { insert, remove } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function Cash() {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const cash = cashAt(s, today());
  const [v, setV] = useState('');
  const n = parseAmount(v), gap = n !== null && cash !== null ? r2(n - cash) : 0;
  async function save() { await write((db) => insert(db, 'cash_checkpoints', { date: today(), amount: n! })); router.back(); }
  async function del(id: number) { if (await ask('Delete this balance?', 'Cash will be worked out from the one before it.', 'Delete', true)) await write((db) => remove(db, 'cash_checkpoints', id)); }
  return (
    <Page keyboard top={<TopBar title="Cash balance" />} footer={<Button label="Save balance" onPress={save} disabled={n === null} />}>
      <Txt>{cash === null ? 'Add up what is in your bank accounts and wallet right now. From then on, everything you record moves this balance for you.' : `By your records you should have ${money(cash, currency)}. Check your accounts and enter the real total.`}</Txt>
      <AmountField label="What you have right now" value={v} onChange={setV} autoFocus hint={gap ? `${money(Math.abs(gap), currency)} ${gap < 0 ? 'less' : 'more'} than your records show. ${gap < 0 ? 'Some spending may not be recorded.' : 'Some income may not be recorded.'}` : undefined} />
      {s.checkpoints.length ? <Section title="Balances you entered"><List>{[...s.checkpoints].reverse().map((c) => <Row key={c.id} title={dateLabel(c.date)} right={money(c.amount, currency)} onPress={() => del(c.id)} />)}</List></Section> : null}
    </Page>
  );
}
