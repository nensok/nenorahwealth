import { useState } from 'react';
import { View } from 'react-native';
import { AmountField, List, Notice, Page, Row, Section, TopBar, Txt } from '@/components/ui';
import { currentYM, monthLabel, shiftYM, today } from '@/lib/core/dates';
import { debtsAt, monthlyRate } from '@/lib/core/derive';
import { simulate, type Strategy } from '@/lib/core/debts';
import { money, parseAmount, sum } from '@/lib/core/money';
import { useCurrency, useSnap } from '@/stores/app';

export default function Compare() {
  const s = useSnap(), currency = useCurrency();
  const [extra, setExtra] = useState('');
  const debts = debtsAt(s, today()).filter((d) => d.direction === 'owe' && !d.cleared).map((d) => ({ id: d.id, name: d.name, balance: d.balance, monthlyRate: monthlyRate(d), payment: d.payment }));
  const usual = sum(debts.map((d) => d.payment)), more = parseAmount(extra) ?? 0;
  const run = (k: Strategy) => simulate(debts, more, k);
  const a = run('smallest'), b = run('interest');
  const when = (m: number) => monthLabel(shiftYM(currentYM(), m));
  const block = (title: string, why: string, r: ReturnType<typeof run>) => (
    <Section title={title}>
      <Txt tone="muted">{why}</Txt>
      {r === 'never' ? <Notice tone="bad">These payments do not cover the interest. Add more each month.</Notice> : (
        <List>
          <Row title="Debt-free" right={when(r.months)} rightDetail={`${r.months} ${r.months === 1 ? 'month' : 'months'}`} />
          <Row title="Interest still to pay" right={money(r.interest, currency)} />
          {r.order.map((o) => <Row key={o.id} title={`${o.name} cleared`} right={when(o.month)} />)}
        </List>
      )}
    </Section>
  );
  const diff = a !== 'never' && b !== 'never' ? a.interest - b.interest : 0;
  return (
    <Page keyboard top={<TopBar title="Ways to clear your debts" />}>
      <AmountField label="Extra you can pay each month" value={extra} onChange={setExtra} hint={`On top of the ${money(usual, currency)} you already pay across ${debts.length} debts. As each one clears, its payment moves to the next.`} />
      {usual + more <= 0 ? <Notice>Set a monthly payment on your debts, or enter an extra amount, to compare.</Notice> : (
        <>
          {a !== 'never' && b !== 'never' ? <Notice>{diff > 0 ? `Highest interest first saves you ${money(diff, currency)} in interest.${a.order[0].month < b.order[0].month ? ` Smallest first gives you an earlier win: ${a.order[0].name} is gone by ${when(a.order[0].month)}.` : ''}` : 'Both ways cost the same in interest, so pick the one you prefer.'}</Notice> : null}
          {block('Smallest first', 'Extra money goes to the smallest balance, so debts disappear sooner.', a)}
          {block('Highest interest first', 'Extra money goes to the most expensive debt, so less is lost to interest.', b)}
        </>
      )}
      <View />
    </Page>
  );
}
