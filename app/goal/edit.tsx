import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AmountField, Button, DateField, Field, Page, TopBar } from '@/components/ui';
import { addMonths, today, type ISODate } from '@/lib/core/dates';
import { parseAmount, toInput } from '@/lib/core/money';
import { insert, update } from '@/lib/db/repo';
import { useApp, useSnap } from '@/stores/app';

export default function GoalEdit() {
  const s = useSnap(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ id?: string }>();
  const g = p.id ? s.goals.find((x) => x.id === Number(p.id)) : undefined;
  const [name, setName] = useState(g?.name ?? ''), [target, setTarget] = useState(toInput(g?.target)), [date, setDate] = useState<ISODate | null>(g?.targetDate ?? null);
  const [error, setError] = useState<{ name?: string; target?: string }>({});
  async function save() {
    const n = parseAmount(target), e = { name: name.trim() ? undefined : 'Enter a name.', target: n && n > 0 ? undefined : 'Enter how much you need.' };
    setError(e);
    if (e.name || e.target) return;
    const d = { name: name.trim(), target: n!, targetDate: date };
    if (g) { await write((db) => update(db, 'goals', g.id, d)); router.back(); } else router.replace(`/goal/${await write((db) => insert(db, 'goals', d))}`);
  }
  return (
    <Page keyboard top={<TopBar title={g ? 'Edit goal' : 'Add a savings goal'} />} footer={<Button label={g ? 'Save changes' : 'Add goal'} onPress={save} />}>
      <Field label="Saving for" value={name} onChangeText={setName} error={error.name} placeholder="For example, Emergency fund" autoFocus={!g} />
      <AmountField label="Target" value={target} onChange={setTarget} error={error.target} />
      <DateField label="Needed by (optional)" value={date} onChange={setDate} min={today()} max={addMonths(today(), 360)} optional={() => setDate(null)} />
    </Page>
  );
}
