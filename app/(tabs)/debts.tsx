import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Progress } from '@/components/figures';
import { Button, Empty, LinkButton, List, Money, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { space } from '@/lib/app/theme';
import { dueLabel, monthLabel, today, ymOf } from '@/lib/core/dates';
import { debtsAt, type DebtView } from '@/lib/core/derive';
import { money, sum } from '@/lib/core/money';
import { useCurrency, useSnap } from '@/stores/app';

export default function Debts() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), now = today();
  const [showCleared, setShow] = useState(false);
  const all = debtsAt(s, now), open = all.filter((d) => !d.cleared), cleared = all.filter((d) => d.cleared);
  const owe = open.filter((d) => d.direction === 'owe'), owed = open.filter((d) => d.direction === 'owed');
  const known = owe.length > 0 && owe.every((d) => d.clearsOn);
  const free = known ? owe.map((d) => d.clearsOn!).sort().pop()! : null;
  const row = (d: DebtView) => {
    return (
      <Row key={d.id} title={d.name} onPress={() => router.push(`/debt/${d.id}`)} right={money(d.balance, currency)} rightDetail={`of ${money(d.principal + d.charged, currency)}`}
        detail={d.cleared ? 'Cleared' : d.payoff === 'never' ? 'Payment does not cover the interest' : d.nextPayment ? `${d.payment ? money(Math.min(d.payment, d.balance), currency) : 'Due'}${d.payment ? ', ' : ' '}${dueLabel(d.nextPayment, now).replace(/^./, (c) => c.toLowerCase())}` : d.clearsOn ? `Clears ${monthLabel(ymOf(d.clearsOn))}` : 'No date set'}>
        <Progress value={d.paid} of={d.principal + d.charged} color={t.slots[d.direction === 'owe' ? 3 : 0]} />
      </Row>
    );
  };
  return (
    <Page top={<TopBar title="Debts" back={false} />} footer={<Button label="Add a debt" icon="add" onPress={() => router.push('/debt/edit')} />}>
      <View style={{ gap: space.xs }}>
        <Txt tone="muted">You owe</Txt>
        <Money n={sum(owe.map((d) => d.balance))} v="display" fit />
        {free ? <Txt>{`Debt-free in ${monthLabel(ymOf(free))} at your current payments`}</Txt> : owe.length ? <Txt tone="muted">Set a monthly payment on each debt to see when you will be free of them.</Txt> : null}
        {owe.length > 1 ? <LinkButton label="Compare ways to clear them" onPress={() => router.push('/debt/compare')} /> : null}
      </View>
      {owe.length ? <List>{owe.map(row)}</List> : <Empty title="You owe nothing here" body="Add loans, cooperative advances or money borrowed from a friend, and track each repayment." />}
      {owed.length ? <Section title={`Owed to you: ${money(sum(owed.map((d) => d.balance)), currency)}`}><List>{owed.map(row)}</List></Section> : null}
      {cleared.length ? <Section title={`Cleared (${cleared.length})`} action={showCleared ? 'Hide' : 'Show'} onAction={() => setShow(!showCleared)}>{showCleared ? <List>{cleared.map(row)}</List> : <View />}</Section> : null}
    </Page>
  );
}
