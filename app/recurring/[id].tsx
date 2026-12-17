import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AmountField, Button, Choice, DateField, Field, Page, Segmented, TopBar, Txt, useTheme, Wrap } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { addMonths, parts, today, type Frequency } from '@/lib/core/dates';
import { parseAmount, toInput } from '@/lib/core/money';
import { insert, recordDue, remove, update } from '@/lib/db/repo';
import { useApp, useSnap } from '@/stores/app';

export default function RegularEdit() {
  const t = useTheme(), s = useSnap(), write = useApp((x) => x.write);
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = id === 'new' ? undefined : s.recurring.find((x) => x.id === Number(id));
  const [type, setType] = useState<'income' | 'expense'>(r?.type ?? 'expense');
  const [amount, setAmount] = useState(toInput(r?.amount));
  const [title, setTitle] = useState(r?.title ?? '');
  const [categoryId, setCategory] = useState(r?.categoryId ?? s.categories[0]?.id ?? 1);
  const [frequency, setFrequency] = useState<Frequency>(r?.frequency ?? 'monthly');
  const [date, setDate] = useState(r?.nextDueDate ?? today());
  const [error, setError] = useState<{ amount?: string; title?: string }>({});
  async function save() {
    const n = parseAmount(amount);
    const e = { amount: n && n > 0 ? undefined : 'Enter an amount above zero.', title: title.trim() ? undefined : 'Give it a name.' };
    setError(e);
    if (e.amount || e.title) return;
    const data = { type, amount: n!, title: title.trim(), categoryId: type === 'expense' ? categoryId : null, frequency, nextDueDate: date, anchorDay: r && r.nextDueDate === date ? r.anchorDay : parts(date).d };
    try {
      await write(async (db) => { if (r) await update(db, 'recurring_transactions', r.id, data); else await insert(db, 'recurring_transactions', { ...data, active: true }); await recordDue(db); });
      router.back();
    } catch (err) { tell('Could not save', String(err)); }
  }
  async function del() {
    if (!r) return;
    if (!(await ask(`Delete ${r.title}?`, 'Entries already recorded stay.', 'Delete', true))) return;
    router.back();
    await write((db) => remove(db, 'recurring_transactions', r.id));
  }
  return (
    <Page keyboard top={<TopBar title={r ? 'Edit regular item' : 'Add a regular item'} />} footer={<Button label={r ? 'Save changes' : 'Add regular item'} onPress={save} />}>
      <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
      <Field label="Name" value={title} onChangeText={setTitle} error={error.title} placeholder={type === 'income' ? 'For example, Salary' : 'For example, Rent'} />
      <AmountField label="Amount" value={amount} onChange={setAmount} error={error.amount} />
      {type === 'expense' ? <View style={{ gap: 8 }}><Txt v="strong">Category</Txt><Wrap>{s.categories.map((c) => <Choice key={c.id} label={c.name} color={t.slots[(s.buckets.find((b) => b.id === c.bucketId)?.slot ?? 0) % 8]} on={c.id === categoryId} onPress={() => setCategory(c.id)} />)}</Wrap></View> : null}
      <View style={{ gap: 8 }}><Txt v="strong">How often</Txt><Segmented<Frequency> value={frequency} onChange={setFrequency} options={[{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} /></View>
      <DateField label="Next date" value={date} onChange={setDate} min={today()} max={addMonths(today(), 24)} hint={date === today() ? 'It will be recorded today, then again each time it falls due.' : undefined} />
      {r ? <Button label="Delete" kind="danger" onPress={del} /> : null}
    </Page>
  );
}
