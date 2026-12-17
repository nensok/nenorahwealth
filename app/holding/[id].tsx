import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { TrendLine } from '@/components/figures';
import { Button, IconButton, List, Money, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { space } from '@/lib/app/theme';
import { dateLabel, today } from '@/lib/core/dates';
import { holdingsAt } from '@/lib/core/derive';
import { tradeCash } from '@/lib/core/holdings';
import { money, pct } from '@/lib/core/money';
import { deleteHolding } from '@/lib/db/repo';
import { TRADE_LABEL } from '@/lib/reports/build';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function HoldingScreen() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const h = holdingsAt(s, today()).find((x) => x.id === id);
  if (!h) return null;
  const stock = h.assetType === 'stock';
  const trades = s.trades.filter((x) => x.investmentId === id), prices = s.prices.filter((p) => p.investmentId === id);
  const m = (n: number, sign = false) => money(n, currency, { sign });
  const go = (type: string) => () => router.push(`/trade?holding=${id}&type=${type}`);
  async function del() {
    if (!h) return;
    if (!(await ask(`Delete ${h.stockName}?`, 'Its whole history goes too, including its effect on your cash balance. If you sold it, record a sale instead.', 'Delete', true))) return;
    router.back();
    try { await write((db) => deleteHolding(db, id)); } catch (e) { tell('Could not delete', String(e)); }
  }
  return (
    <Page top={<TopBar title={h.stockName} right={<IconButton name="edit" label="Edit details" onPress={() => router.push(`/holding/edit?id=${id}`)} style={{ marginRight: -12 }} />} />}>
      <View style={{ gap: space.m }}>
        <View>
          <Txt tone="muted">{h.ticker ? `${h.ticker}, worth` : 'Worth'}</Txt>
          <Money n={h.value} v="display" fit />
          <Txt tone={h.totalReturn > 0 ? 'good' : h.totalReturn < 0 ? 'bad' : 'muted'}>{h.totalReturn === 0 ? 'No gain or loss yet' : `${h.totalReturn > 0 ? 'Up' : 'Down'} ${m(Math.abs(h.totalReturn))}${h.returnPct === null ? '' : ` (${pct(Math.abs(h.returnPct))})`} in total`}</Txt>
        </View>
        <TrendLine data={prices.map((p) => ({ date: p.date, total: p.value }))} color={t.slots[stock ? 5 : 4]} />
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Button label={stock ? 'Buy' : 'Deposit'} onPress={go(stock ? 'buy' : 'deposit')} style={{ flex: 1 }} />
          <Button label={stock ? 'Sell' : 'Withdraw'} kind="quiet" onPress={go(stock ? 'sell' : 'withdraw')} style={{ flex: 1 }} />
          <Button label="Dividend" kind="quiet" onPress={go('dividend')} style={{ flex: 1 }} />
        </View>
      </View>
      <List>
        <Row title={stock ? 'Price now' : 'Value now'} detail={h.priceDate ? `Entered ${dateLabel(h.priceDate)}` : stock ? 'Using your last trade price' : 'Using your deposits'} right={m(stock ? h.price ?? 0 : h.value)} onPress={() => router.push('/prices')} chevron />
        {stock ? <Row title="Units" right={Number(h.units.toFixed(4)).toLocaleString('en')} /> : null}
        {stock ? <Row title="Average cost" detail="Fees included" right={m(h.avgCost)} /> : null}
        <Row title={stock ? 'Cost of what you hold' : 'Deposited, less withdrawn'} right={m(h.invested)} />
        {stock ? <Row title="Gain if sold today" detail="Before selling fees" right={m(h.unrealised, true)} /> : null}
        {h.realised ? <Row title="Gain from past sales" right={m(h.realised, true)} /> : null}
        {h.dividends ? <Row title="Dividends received" right={m(h.dividends)} /> : null}
      </List>
      <Section title="History">
        {trades.length ? (
          <List>{trades.map((x) => {
            const units = stock && x.type !== 'dividend';
            return <Row key={x.id} title={TRADE_LABEL[x.type]} detail={x.legacy ? `${dateLabel(x.date)}. From version 1, not counted` : `${dateLabel(x.date)}${x.notes ? `. ${x.notes}` : ''}`} right={x.legacy || x.type === 'opening' ? m(x.quantity * x.price) : m(tradeCash(x), true)} rightDetail={units ? `${Number(x.quantity.toFixed(4)).toLocaleString('en')} at ${m(x.price)}` : undefined}
              onPress={() => router.push(`/trade?holding=${id}&id=${x.id}`)} />;
          })}</List>
        ) : <Txt tone="muted">Nothing recorded yet.</Txt>}
      </Section>
      <Button label="Delete this investment" kind="danger" onPress={del} />
    </Page>
  );
}
