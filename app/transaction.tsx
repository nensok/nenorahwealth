import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AmountField, Button, Choice, DateField, Field, LinkButton, Page, TopBar, Txt, useTheme, Wrap } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { today } from '@/lib/core/dates';
import { parseAmount, toInput } from '@/lib/core/money';
import { remove, saveExpense, saveIncome } from '@/lib/db/repo';
import { useApp, useSnap } from '@/stores/app';

export default function Transaction() {
  const t = useTheme(), s = useSnap(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ kind: string; id?: string }>();
  const isIn = p.kind === 'income', id = p.id ? Number(p.id) : null;
  const inc = isIn && id ? s.income.find((x) => x.id === id) : undefined;
  const exp = !isIn && id ? s.expenses.find((x) => x.id === id) : undefined;
  const [amount, setAmount] = useState(toInput(inc?.amount ?? exp?.amount));
  const [name, setName] = useState(inc?.source ?? exp?.description ?? '');
  const [categoryId, setCategory] = useState<number | null>(exp?.categoryId ?? s.expenses[0]?.categoryId ?? null);
  const [date, setDate] = useState(inc?.date ?? exp?.date ?? today());
  const [notes, setNotes] = useState(inc?.notes ?? '');
  const [error, setError] = useState<{ amount?: string; name?: string; cat?: string }>({});
  const [busy, setBusy] = useState(false);
  const slot = (bucketId: number) => t.slots[(s.buckets.find((b) => b.id === bucketId)?.slot ?? 0) % 8];
  const sources = [...new Set(s.income.map((i) => i.source))].slice(0, 4);

  async function save() {
    const n = parseAmount(amount);
    const e = { amount: n && n > 0 ? undefined : 'Enter an amount above zero.', name: isIn && !name.trim() ? 'Say where it came from.' : undefined, cat: !isIn && !categoryId ? 'Choose a category.' : undefined };
    setError(e);
    if (e.amount || e.name || e.cat) return;
    setBusy(true);
    try {
      await write<unknown>((db) => (isIn ? saveIncome(db, id, { amount: n!, source: name.trim(), date, notes: notes.trim() || null }) : saveExpense(db, id, { amount: n!, description: name.trim(), categoryId: categoryId!, date })));
      router.back();
    } catch (err) { tell('Could not save', String(err)); setBusy(false); }
  }
  async function del() {
    if (!(await ask(`Delete this ${isIn ? 'income' : 'expense'}?`, 'This cannot be undone.', 'Delete', true))) return;
    router.back();
    await write((db) => remove(db, isIn ? 'income' : 'expenses', id!));
  }
  return (
    <Page keyboard top={<TopBar title={`${id ? 'Edit' : 'Add'} ${isIn ? 'income' : 'expense'}`} />} footer={<Button label={id ? 'Save changes' : `Add ${isIn ? 'income' : 'expense'}`} onPress={save} busy={busy} />}>
      <AmountField label="Amount" value={amount} onChange={(x) => { setAmount(x); setError({ ...error, amount: undefined }); }} error={error.amount} autoFocus={!id} />
      {isIn ? null : (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Txt v="strong">Category</Txt><LinkButton label="Edit" onPress={() => router.push('/categories')} /></View>
          <Wrap>{s.categories.map((c) => <Choice key={c.id} label={c.name} color={slot(c.bucketId)} on={categoryId === c.id} onPress={() => setCategory(c.id)} />)}</Wrap>
          {error.cat ? <Txt v="small" tone="bad">{error.cat}</Txt> : null}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Field label={isIn ? 'From' : 'What for (optional)'} value={name} onChangeText={(x) => { setName(x); setError({ ...error, name: undefined }); }} error={error.name} placeholder={isIn ? 'For example, Salary' : 'For example, Fuel'} />
        {isIn && !name && sources.length ? <Wrap>{sources.map((x) => <Choice key={x} label={x} on={false} onPress={() => setName(x)} />)}</Wrap> : null}
      </View>
      <DateField label="Date" value={date} onChange={setDate} />
      {isIn ? <Field label="Note (optional)" value={notes} onChangeText={setNotes} /> : null}
      {id ? <Button label="Delete" kind="danger" onPress={del} /> : null}
    </Page>
  );
}
