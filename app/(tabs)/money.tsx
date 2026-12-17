import { router } from 'expo-router';
import { useState } from 'react';
import { SectionList, View } from 'react-native';
import { Button, Empty, Field, IconButton, Money, MonthSwitch, Row, Segmented, TopBar, Txt, useTheme } from '@/components/ui';
import { radius, space } from '@/lib/app/theme';
import { dateLabel, monthLabel, type ISODate } from '@/lib/core/dates';
import { inPeriod } from '@/lib/core/derive';
import { money, sum } from '@/lib/core/money';
import { useApp, useCurrency, useSnap } from '@/stores/app';

type Filter = 'all' | 'out' | 'in';
interface Item { key: string; id: number; kind: 'income' | 'expense'; title: string; detail: string; amount: number; date: ISODate }

export default function MoneyTab() {
  const t = useTheme(), s = useSnap(), currency = useCurrency();
  const { ym, set } = useApp();
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const cat = new Map(s.categories.map((c) => [c.id, c.name]));
  const all: Item[] = [
    ...s.income.map((i): Item => ({ key: `i${i.id}`, id: i.id, kind: 'income', title: i.source, detail: i.notes ?? 'Income', amount: i.amount, date: i.date })),
    ...s.expenses.map((e): Item => ({ key: `e${e.id}`, id: e.id, kind: 'expense', title: e.description || cat.get(e.categoryId) || 'Expense', detail: e.description ? cat.get(e.categoryId) ?? '' : '', amount: -e.amount, date: e.date })),
  ];
  const term = searching ? q.trim().toLowerCase() : '';
  // Searching looks through every month; otherwise only the month on screen.
  const found = all.filter((x) => (term ? `${x.title} ${x.detail} ${Math.abs(x.amount)}`.toLowerCase().includes(term.replace(/,/g, '')) : inPeriod(x.date, ym)) && (filter === 'all' || (filter === 'in') === (x.kind === 'income')));
  const days = [...new Set(found.map((x) => x.date))].sort().reverse().map((d) => ({ date: d, data: found.filter((x) => x.date === d) }));
  const inn = sum(found.filter((x) => x.amount > 0).map((x) => x.amount)), out = -sum(found.filter((x) => x.amount < 0).map((x) => x.amount));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TopBar title="Money" back={false} right={<><IconButton name={searching ? 'close' : 'search'} label={searching ? 'Close search' : 'Search'} onPress={() => { setSearching(!searching); setQ(''); }} /><IconButton name="event-repeat" label="Regular items" onPress={() => router.push('/recurring')} style={{ marginRight: -12 }} /></>}>
        {searching ? <Field value={q} onChangeText={setQ} autoFocus placeholder="Search every month" returnKeyType="search" /> : <MonthSwitch ym={ym} maxAhead={0} onChange={(n) => set({ ym: n })} />}
        <Segmented<Filter> value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'out', label: 'Spent' }, { value: 'in', label: 'Received' }]} />
      </TopBar>
      <SectionList sections={days} keyExtractor={(x) => x.key} stickySectionHeadersEnabled={false} contentContainerStyle={{ padding: space.l, paddingTop: space.s, paddingBottom: space.xl }} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={found.length ? (
          <View style={{ flexDirection: 'row', gap: space.xl, marginBottom: space.s }}>
            {filter !== 'out' ? <View style={{ flex: 1 }}><Txt v="small" tone="muted">Received</Txt><Money n={inn} v="heading" fit /></View> : null}
            {filter !== 'in' ? <View style={{ flex: 1 }}><Txt v="small" tone="muted">Spent</Txt><Money n={out} v="heading" fit /></View> : null}
          </View>) : null}
        ListEmptyComponent={term ? <Txt tone="muted">{`Nothing matches “${q.trim()}”.`}</Txt> : searching ? <Txt tone="muted">Type a name, a category or an amount.</Txt> : <Empty title={`Nothing recorded in ${monthLabel(ym)}`} body="Add what you spent or received and it will show here." />}
        renderSectionHeader={({ section }) => <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.l, paddingBottom: space.s }}><Txt v="small" tone="muted">{dateLabel(section.date)}</Txt>{section.data.length > 1 ? <Txt v="small" tone="muted">{money(sum(section.data.map((x) => x.amount)), currency, { sign: true })}</Txt> : null}</View>}
        renderItem={({ item: x, index, section }) => (
          <View style={{ backgroundColor: t.surface, overflow: 'hidden', borderTopLeftRadius: index ? 0 : radius.panel, borderTopRightRadius: index ? 0 : radius.panel, borderBottomLeftRadius: index === section.data.length - 1 ? radius.panel : 0, borderBottomRightRadius: index === section.data.length - 1 ? radius.panel : 0, borderTopWidth: index ? 1 : 0, borderColor: t.line }}>
            <Row title={x.title} detail={x.detail} right={money(x.amount, currency, { sign: true })} rightTone={x.amount > 0 ? 'good' : 'ink'} onPress={() => router.push(`/transaction?kind=${x.kind}&id=${x.id}`)} />
          </View>
        )} />
      <View style={{ flexDirection: 'row', gap: space.m, padding: space.l, paddingTop: space.m, backgroundColor: t.bg }}>
        <Button label="Expense" icon="remove" onPress={() => router.push('/transaction?kind=expense')} style={{ flex: 1 }} />
        <Button label="Income" icon="add" kind="quiet" onPress={() => router.push('/transaction?kind=income')} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
