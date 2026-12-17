import { router } from 'expo-router';
import { Switch } from 'react-native';
import { Button, Empty, List, Page, Row, TopBar, Txt, useTheme } from '@/components/ui';
import { dateLabel } from '@/lib/core/dates';
import { money } from '@/lib/core/money';
import { setRecurringActive } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function Regular() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  return (
    <Page top={<TopBar title="Regular items" />} footer={<Button label="Add a regular item" icon="add" onPress={() => router.push('/recurring/new')} />}>
      <Txt tone="muted">Recorded for you on the day they fall due, when you open the app.</Txt>
      {s.recurring.length ? (
        <List>{s.recurring.map((r) => <Row key={r.id} title={r.title} detail={`${money(r.type === 'income' ? r.amount : -r.amount, currency, { sign: true })} ${r.frequency}${r.active ? `, next ${dateLabel(r.nextDueDate)}` : ', switched off'}`} onPress={() => router.push(`/recurring/${r.id}`)}
          left={<Switch accessibilityLabel={`${r.title} on`} value={r.active} onValueChange={(v) => { write((db) => setRecurringActive(db, r, v)); }} trackColor={{ false: t.line, true: t.slots[0] }} thumbColor="#FFFFFF" />} chevron />)}</List>
      ) : <Empty title="No regular items yet" body="Good ones to start with: salary, rent, data, tithe and monthly subscriptions." />}
    </Page>
  );
}
