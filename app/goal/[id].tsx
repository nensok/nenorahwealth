import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Progress } from '@/components/figures';
import { AmountField, Button, DateField, IconButton, List, Money, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { ask } from '@/lib/app/dialog';
import { space } from '@/lib/app/theme';
import { dateLabel, parts, today } from '@/lib/core/dates';
import { goalSaved } from '@/lib/core/derive';
import { money, parseAmount } from '@/lib/core/money';
import { deleteGoal, insert, remove } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function GoalScreen() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write), now = today();
  const id = Number(useLocalSearchParams<{ id: string }>().id), g = s.goals.find((x) => x.id === id);
  const [amount, setAmount] = useState(''), [date, setDate] = useState(now), [error, setError] = useState<string | null>(null);
  if (!g) return null;
  const saved = goalSaved(s, id, now), rest = g.target - saved;
  const a = parts(now), b = g.targetDate ? parts(g.targetDate) : null;
  const months = b ? (b.y - a.y) * 12 + b.m - a.m : 0;
  async function move(dir: 1 | -1) {
    const n = parseAmount(amount);
    if (!n) return setError('Enter an amount above zero.');
    if (dir < 0 && n > saved) return setError(`There is only ${money(saved, currency)} in this goal.`);
    await write((db) => insert(db, 'goal_entries', { goalId: id, amount: dir * n, date }));
    setAmount(''); setError(null);
  }
  async function delEntry(entry: number) { if (await ask('Delete this entry?', 'This cannot be undone.', 'Delete', true)) await write((db) => remove(db, 'goal_entries', entry)); }
  async function del() {
    if (!g) return;
    if (!(await ask(`Delete ${g.name}?`, saved > 0 ? `The ${money(saved, currency)} in it goes back to your cash balance, and its history is removed.` : 'Its history is removed.', 'Delete', true))) return;
    router.back();
    await write((db) => deleteGoal(db, id));
  }
  return (
    <Page keyboard top={<TopBar title={g.name} right={<IconButton name="edit" label="Edit goal" onPress={() => router.push(`/goal/edit?id=${id}`)} style={{ marginRight: -12 }} />} />}>
      <View style={{ gap: space.m }}>
        <View><Txt tone="muted">Saved</Txt><Money n={saved} v="display" fit /><Txt tone="muted">{`of ${money(g.target, currency)}`}</Txt></View>
        <Progress value={saved} of={g.target} color={t.slots[1]} />
        <Txt>{rest <= 0 ? 'You have reached this goal.' : g.targetDate && months > 0 ? `Save ${money(Math.ceil(rest / months), currency)} a month to finish by ${dateLabel(g.targetDate)}.` : g.targetDate ? `${money(rest, currency)} to go, due ${dateLabel(g.targetDate)}.` : `${money(rest, currency)} to go.`}</Txt>
      </View>
      <View style={{ gap: space.m }}>
        <AmountField label="Amount" value={amount} onChange={(x) => { setAmount(x); setError(null); }} error={error} />
        <DateField label="Date" value={date} onChange={setDate} />
        <View style={{ flexDirection: 'row', gap: space.m }}><Button label="Put in" onPress={() => move(1)} style={{ flex: 1 }} /><Button label="Take out" kind="quiet" onPress={() => move(-1)} style={{ flex: 1 }} /></View>
      </View>
      <Section title="History">
        {s.goalEntries.some((e) => e.goalId === id) ? <List>{s.goalEntries.filter((e) => e.goalId === id).map((e) => <Row key={e.id} title={e.amount > 0 ? 'Put in' : 'Taken out'} detail={dateLabel(e.date)} right={money(e.amount, currency, { sign: true })} onPress={() => delEntry(e.id)} />)}</List> : <Txt tone="muted">Nothing put in yet.</Txt>}
      </Section>
      <Button label="Delete this goal" kind="danger" onPress={del} />
    </Page>
  );
}
