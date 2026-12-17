import { router } from 'expo-router';
import { View } from 'react-native';
import { Band, Progress } from '@/components/figures';
import { Button, Dot, Empty, List, Money, MonthSwitch, Notice, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { space } from '@/lib/app/theme';
import { MONTHS, monthLabel } from '@/lib/core/dates';
import { allocationFor, bucketLines, inPeriod, planFor, previousPlan } from '@/lib/core/derive';
import { money, r2, sum } from '@/lib/core/money';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function PlanTab() {
  const t = useTheme(), s = useSnap(), currency = useCurrency();
  const { ym, set } = useApp();
  const plan = planFor(s, ym), a = allocationFor(s, ym), prev = previousPlan(s, ym);
  const lines = bucketLines(s, ym);
  const limits = s.limits.filter((l) => l.month === ym.month && l.year === ym.year)
    .map((l) => ({ ...l, cat: s.categories.find((c) => c.id === l.categoryId), spent: sum(s.expenses.filter((e) => e.categoryId === l.categoryId && inPeriod(e.date, ym)).map((e) => e.amount)) }))
    .filter((l) => l.cat).sort((x, y) => y.spent / y.amount - x.spent / x.amount);

  return (
    <Page top={<TopBar title="Plan" back={false}><MonthSwitch ym={ym} onChange={(n) => set({ ym: n })} /></TopBar>}>
      {plan && a ? (
        <>
          <View style={{ gap: space.m }}>
            <View>
              <Txt tone="muted">Salary</Txt>
              <Money n={plan.salary} v="display" fit />
            </View>
            <Band track={t.track} height={36} label={`Salary split: ${lines.filter((b) => b.planned).map((b) => `${b.name} ${money(b.planned, currency)}`).join(', ')}`}
              parts={[...lines.map((b) => ({ key: b.id, value: b.planned, color: t.slots[b.slot % 8] })), { key: 'left', value: Math.max(0, a.left), color: t.track }]} />
            {a.left > 0 ? <Notice>{`${money(a.left, currency)} has no job yet.`}</Notice> : a.left < 0 ? <Notice tone="bad">{`This plan promises ${money(-a.left, currency)} more than the salary.`}</Notice> : <Txt v="small" tone="good">Every naira has a job.</Txt>}
            <Button label="Change this plan" kind="quiet" onPress={() => router.push('/plan-edit')} />
          </View>
          <Section title="How it is going">
            <List>
              {lines.filter((b) => b.planned || b.actual).map((b) => {
                const spend = b.kind === 'spend', rest = r2(b.planned - b.actual);
                return (
                  <Row key={b.id} title={b.name} left={<Dot color={t.slots[b.slot % 8]} />} right={money(b.actual, currency)} rightDetail={`of ${money(b.planned, currency)}`}
                    detail={rest === 0 && b.planned ? 'Done' : spend ? (rest >= 0 ? `${money(rest, currency)} left` : `${money(-rest, currency)} over`) : rest > 0 ? `${money(rest, currency)} to go` : `${money(-rest, currency)} extra`}>
                    <Progress value={b.actual} of={b.planned} color={t.slots[b.slot % 8]} over={spend ? t.bad : undefined} />
                  </Row>
                );
              })}
            </List>
          </Section>
        </>
      ) : (
        <Empty title={`No plan for ${monthLabel(ym)}`} body={prev ? `Start from your ${MONTHS[prev.month - 1]} plan and adjust what changed.` : 'Enter your salary and split it across needs, giving, family, debt, savings and investments.'} action={`Plan ${MONTHS[ym.month - 1]}`} onAction={() => router.push('/plan-edit')} />
      )}
      <Section title="Category limits" action={limits.length ? 'Change' : 'Set limits'} onAction={() => router.push('/limits')}>
        {limits.length ? (
          <List>{limits.map((l) => <Row key={l.id} title={l.cat!.name} detail={l.spent > l.amount ? `${money(l.spent - l.amount, currency)} over the limit` : `${money(l.amount - l.spent, currency)} left`} right={money(l.spent, currency)} rightDetail={`of ${money(l.amount, currency)}`}><Progress value={l.spent} of={l.amount} color={t.slots[0]} over={t.bad} /></Row>)}</List>
        ) : <Txt tone="muted">A limit warns you when one category, such as Food or Data, is running ahead.</Txt>}
      </Section>
    </Page>
  );
}
