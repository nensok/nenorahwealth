import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AmountField, Button, Choice, DateField, Field, Page, TopBar, Wrap } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { today } from '@/lib/core/dates';
import { debtView } from '@/lib/core/derive';
import { money, parseAmount, r2, toInput } from '@/lib/core/money';
import { insert, remove, update } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function DebtPaymentScreen() {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ debt: string; id?: string }>();
  const debt = s.debts.find((x) => x.id === Number(p.debt)), row = p.id ? s.debtPayments.find((x) => x.id === Number(p.id)) : undefined;
  const v = debt ? debtView(s, debt, today()) : null;
  const max = r2((v?.balance ?? 0) + (row?.amount ?? 0));
  const [amount, setAmount] = useState(toInput(row?.amount ?? (v && v.payment > 0 ? Math.min(v.payment, v.balance) : 0))), [date, setDate] = useState(row?.date ?? today()), [notes, setNotes] = useState(row?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  if (!debt || !v) return null;
  async function save() {
    if (!debt) return;
    const n = parseAmount(amount);
    if (!n) return setError('Enter an amount above zero.');
    if (n > max) return setError(`Only ${money(max, currency)} is left on this debt.`);
    const d = { amount: n, date, notes: notes.trim() || null };
    try { await write<unknown>((db) => (row ? update(db, 'debt_payments', row.id, d) : insert(db, 'debt_payments', { ...d, debtId: debt.id }))); router.back(); } catch (e) { tell('Could not save', String(e)); }
  }
  async function del() { if (row && (await ask('Delete this payment?', 'This cannot be undone.', 'Delete', true))) { router.back(); await write((db) => remove(db, 'debt_payments', row.id)); } }
  return (
    <Page keyboard top={<TopBar title={debt.direction === 'owe' ? `Pay ${debt.name}` : `From ${debt.name}`} />} footer={<Button label={row ? 'Save changes' : debt.direction === 'owe' ? 'Record repayment' : 'Record money received'} onPress={save} />}>
      <AmountField label="Amount" value={amount} onChange={(x) => { setAmount(x); setError(null); }} error={error} />
      {row ? null : <Wrap>{v.payment > 0 && v.payment < v.balance ? <Choice label={`Usual ${money(v.payment, currency)}`} on={parseAmount(amount) === v.payment} onPress={() => setAmount(toInput(v.payment))} /> : null}<Choice label={`All ${money(v.balance, currency)}`} on={parseAmount(amount) === v.balance} onPress={() => setAmount(toInput(v.balance))} /></Wrap>}
      <DateField label="Date" value={date} onChange={setDate} min={debt.startDate} />
      <Field label="Note (optional)" value={notes} onChangeText={setNotes} />
      {row ? <Button label="Delete" kind="danger" onPress={del} /> : null}
    </Page>
  );
}
