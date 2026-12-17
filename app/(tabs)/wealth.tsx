import { router } from 'expo-router';
import { View } from 'react-native';
import { Band, Progress } from '@/components/figures';
import { Button, Dot, Empty, List, Money, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { space } from '@/lib/app/theme';
import { dateLabel, daysBetween, today } from '@/lib/core/dates';
import { goalSaved, holdingsAt, type HoldingView } from '@/lib/core/derive';
import { money, pct, sum } from '@/lib/core/money';
import { useCurrency, useSnap } from '@/stores/app';

export default function Wealth() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), now = today();
  const all = holdingsAt(s, now), stocks = all.filter((h) => h.assetType === 'stock'), funds = all.filter((h) => h.assetType === 'fund');
  const goals = s.goals.map((g) => ({ ...g, saved: goalSaved(s, g.id, now) }));
  const value = sum(all.map((h) => h.value)), gain = sum(all.map((h) => h.totalReturn)), saved = sum(goals.map((g) => g.saved));
  const split = [{ key: 'Stocks', value: sum(stocks.map((h) => h.value)), color: t.slots[5] }, { key: 'Mutual funds', value: sum(funds.map((h) => h.value)), color: t.slots[4] }, { key: 'Savings goals', value: saved, color: t.slots[1] }].filter((x) => x.value > 0);
  const stale = all.filter((h) => h.value > 0 && (!h.priceDate || daysBetween(h.priceDate, now) > 30)).length;

  const row = (h: HoldingView) => (
    <Row key={h.id} title={h.stockName} onPress={() => router.push(`/holding/${h.id}`)} right={money(h.value, currency)} rightDetail={h.returnPct === null ? undefined : `${money(h.totalReturn, currency, { sign: true })} (${pct(h.returnPct)})`} detailTone={h.totalReturn > 0 ? 'good' : h.totalReturn < 0 ? 'bad' : 'muted'}
      detail={h.assetType === 'stock' ? (h.units > 0 ? `${Number(h.units.toFixed(4)).toLocaleString('en')} units at ${money(h.price ?? 0, currency)}` : h.realised || h.dividends ? 'Sold' : 'No trades yet') : h.priceDate ? `Valued ${dateLabel(h.priceDate)}` : 'No value entered yet'} />
  );
  return (
    <Page top={<TopBar title="Wealth" back={false} />}>
      <View style={{ gap: space.m }}>
        <View>
          <Txt tone="muted">{goals.length ? 'Investments and savings' : 'Investments'}</Txt>
          <Money n={value + saved} v="display" fit />
          {gain ? <Txt tone={gain > 0 ? 'good' : 'bad'}>{`${gain > 0 ? 'Gained' : 'Lost'} ${money(Math.abs(gain), currency)} on investments so far`}</Txt> : null}
        </View>
        {split.length > 1 ? (
          <>
            <Band parts={split} track={t.track} label={split.map((x) => `${x.key} ${money(x.value, currency)}`).join(', ')} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l, rowGap: 4 }}>{split.map((x) => <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={x.color} /><Txt v="small">{`${x.key} ${pct((x.value / (value + saved)) * 100, 0)}`}</Txt></View>)}</View>
          </>
        ) : null}
        {all.length ? <Button label={stale ? `Update values (${stale} over a month old)` : 'Update prices and values'} kind="quiet" onPress={() => router.push('/prices')} /> : null}
      </View>
      <Section title="Stocks" action="Add" onAction={() => router.push('/holding/edit?type=stock')}>
        {stocks.length ? <List>{stocks.map(row)}</List> : <Empty title="No stocks yet" body="Add a company, then record what you bought. Average cost and gains are worked out for you." />}
      </Section>
      <Section title="Mutual funds" action="Add" onAction={() => router.push('/holding/edit?type=fund')}>
        {funds.length ? <List>{funds.map(row)}</List> : <Empty title="No mutual funds yet" body="Add a fund, record each deposit, and type in its value whenever you check it." />}
      </Section>
      <Section title="Savings goals" action="Add" onAction={() => router.push('/goal/edit')}>
        {goals.length ? <List>{goals.map((g) => <Row key={g.id} title={g.name} detail={g.saved >= g.target ? 'Reached' : `${money(g.target - g.saved, currency)} to go${g.targetDate ? ` by ${dateLabel(g.targetDate)}` : ''}`} right={money(g.saved, currency)} rightDetail={`of ${money(g.target, currency)}`} onPress={() => router.push(`/goal/${g.id}`)}><Progress value={g.saved} of={g.target} color={t.slots[1]} /></Row>)}</List>
          : <Empty title="No savings goals yet" body="Set money aside for rent, school fees or an emergency fund, and watch it fill up." />}
      </Section>
    </Page>
  );
}
