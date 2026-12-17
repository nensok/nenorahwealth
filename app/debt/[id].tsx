import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Progress } from '@/components/figures';
import { Button, IconButton, List, Money, Notice, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { ask } from '@/lib/app/dialog';
import { space } from '@/lib/app/theme';
import { dateLabel, dueLabel, monthLabel, today, ymOf } from '@/lib/core/dates';
import { debtsAt } from '@/lib/core/derive';
import { money, pct } from '@/lib/core/money';
import { deleteDebt } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function DebtScreen() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write), now = today();
  const id = Number(useLocalSearchParams<{ id: string }>().id), d = debtsAt(s, now).find((x) => x.id === id);
  if (!d) return null;
  const owe = d.direction === 'owe', m = (n: number) => money(n, currency), pays = s.debtPayments.filter((p) => p.debtId === id);
  async function del() {
    if (!d) return;
    if (!(await ask(`Delete ${d.name}?`, 'Its payments are removed too. If it is paid off, leave it: cleared debts are kept out of the way.', 'Delete', true))) return;
    router.back();
    await write((db) => deleteDebt(db, id));
  }
  return (
    <Page top={<TopBar title={d.name} right={<IconButton name="edit" label="Edit debt" onPress={() => router.push(`/debt/edit?id=${id}`)} style={{ marginRight: -12 }} />} />} footer={d.cleared ? null : <Button label={owe ? 'Record a repayment' : 'Record money received'} onPress={() => router.push(`/debt/payment?debt=${id}`)} />}>
      <View style={{ gap: space.m }}>
        <View><Txt tone="muted">{owe ? 'You still owe' : 'Still owed to you'}</Txt><Money n={d.balance} v="display" fit /></View>
        <Progress value={d.paid} of={d.principal + d.charged} color={t.slots[owe ? 3 : 0]} />
        {d.cleared ? <Txt tone="good">Cleared.</Txt> : d.payoff === 'never' ? <Notice tone="bad">{`At ${m(d.payment)} a month this never clears: the interest is about ${m((d.balance * d.rate) / 100)} a month. Pay more than that to bring it down.`}</Notice>
          : d.payoff && d.clearsOn ? <Txt>{`At ${m(d.payment)} a month it clears in ${monthLabel(ymOf(d.clearsOn))}${d.payoff.interest ? `, with ${m(d.payoff.interest)} more interest` : ''}.`}</Txt> : <Txt tone="muted">Add a monthly payment to see when it clears.</Txt>}
      </View>
      <List>
        {d.nextPayment ? <Row title="Next due" right={dateLabel(d.nextPayment)} rightDetail={dueLabel(d.nextPayment, now)} detailTone={d.nextPayment < now ? 'bad' : 'muted'} /> : null}
        <Row title={owe ? 'Borrowed' : 'Lent'} detail={dateLabel(d.startDate)} right={m(d.principal)} />
        {d.interest !== 'none' ? <Row title="Interest so far" detail={d.interest === 'once' ? `${pct(d.rate, 2)} one-time` : `${pct(d.rate, 2)} a month on the balance`} right={m(d.charged)} /> : null}
        <Row title={owe ? 'Repaid' : 'Received'} right={m(d.paid)} />
        {d.notes ? <Row title="Note" detail={d.notes} /> : null}
      </List>
      <Section title="Payments">
        {pays.length ? <List>{pays.map((x) => <Row key={x.id} title={dateLabel(x.date)} detail={x.notes ?? undefined} right={m(x.amount)} onPress={() => router.push(`/debt/payment?debt=${id}&id=${x.id}`)} />)}</List> : <Txt tone="muted">None recorded yet.</Txt>}
      </Section>
      <Button label="Delete this debt" kind="danger" onPress={del} />
    </Page>
  );
}
