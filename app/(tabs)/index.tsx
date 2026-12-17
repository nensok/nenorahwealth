import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Band, Mark, TrendLine } from '@/components/figures';
import { Button, Dot, IconButton, LinkButton, List, Money, Notice, Page, Row, Section, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { space } from '@/lib/app/theme';
import { currentYM, dateLabel, daysInMonth, dueLabel, monthLabel, parts, shiftYM, monthEnd, today, addDays, MONTHS } from '@/lib/core/dates';
import { backupDue, bucketLines, leftToSpend, netWorthAt, netWorthHistory, upcoming } from '@/lib/core/derive';
import { money, r2 } from '@/lib/core/money';
import { bringInOlder } from '@/lib/db/older';
import { backUpAndRecord } from '@/lib/export/backup';
import { canSaveToFolder } from '@/lib/export/files';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function Home() {
  const t = useTheme(), inset = useSafeAreaInsets(), currency = useCurrency(), s = useSnap();
  const { settings, older, recorded, set, write, setSettings } = useApp();
  const [merging, setMerging] = useState(false);
  const [backing, setBacking] = useState(false);
  const now = today(), ym = currentYM();
  const left = leftToSpend(s, ym), lines = bucketLines(s, ym);
  const daysToGo = daysInMonth(ym.year, ym.month) - parts(now).d + 1;
  const net = netWorthAt(s, now), history = netWorthHistory(s);
  const lastEnd = monthEnd(shiftYM(ym, -1));
  const before = s.checkpoints.some((c) => c.date <= lastEnd) ? netWorthAt(s, lastEnd).total : null;
  const change = before === null ? null : r2(net.total - before);
  const soon = upcoming(s, now).filter((u) => u.date <= monthEnd(shiftYM(ym, 1))).slice(0, 5);
  const go = (href: Href) => () => router.push(href);
  const backup = backupDue(s, settings.lastBackup, settings.backupSnooze, now);

  async function merge() {
    setMerging(true);
    try {
      const n = await write((db) => bringInOlder(db));
      set({ older: null });
      if (n) tell('Older records added', `${n.income} income, ${n.expenses} expenses and ${n.investments} investments were added. Any regular items came in switched off.`);
    } catch (e) { tell('Could not add the older records', String(e)); }
    setMerging(false);
  }

  async function backUpNow() {
    setBacking(true);
    try { await backUpAndRecord('share'); } catch (e) { tell('Could not back up', e instanceof Error ? e.message : String(e)); }
    setBacking(false);
  }

  return (
    <Page top={
      <View style={{ backgroundColor: t.panel, paddingTop: inset.top + space.s, paddingBottom: space.xl, paddingHorizontal: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.l }}>
          <View style={{ flex: 1 }}><Mark size={32} stem={t.onPanel} bar={t.gold} /></View>
          <IconButton name="summarize" label="Reports" color={t.onPanel} onPress={go('/reports')} />
          <IconButton name="settings" label="Settings" color={t.onPanel} onPress={go('/settings')} style={{ marginRight: -12 }} />
        </View>
        <Txt tone="onPanelMuted">{left.amount < 0 ? `Overspent in ${MONTHS[ym.month - 1]}` : `Left to spend in ${MONTHS[ym.month - 1]}`}</Txt>
        <Money n={Math.abs(left.amount)} v="display" tone="onPanel" fit />
        <Txt v="small" tone="onPanelMuted">
          {left.amount > 0 && left.planned ? `${money(Math.floor(left.amount / daysToGo), currency)} a day for the next ${daysToGo} ${daysToGo === 1 ? 'day' : 'days'}` : left.planned ? `Planned ${money(left.of, currency)} for spending` : left.of > 0 ? 'Income less everything recorded so far' : 'Plan your salary to see this'}
        </Txt>
        {left.planned ? (
          <View style={{ marginTop: space.l }}>
            <Band track={t.panelTrack} label={`Plan for ${monthLabel(ym)}. ${lines.filter((b) => b.planned).map((b) => `${b.name}: ${money(b.actual, currency)} of ${money(b.planned, currency)}`).join(', ')}`}
              parts={lines.map((b) => ({ key: b.id, value: b.planned, color: t.panelSlots[b.slot % 8], used: b.planned ? b.actual / b.planned : 0 }))} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l, rowGap: 4, marginTop: space.m }}>
              {lines.filter((b) => b.planned > 0).map((b) => <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={t.panelSlots[b.slot % 8]} /><Txt v="small" tone="onPanel">{b.name}</Txt></View>)}
            </View>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.m, marginTop: space.xl }}>
          {left.planned
            ? <><Button label="Expense" icon="remove" kind="gold" onPress={go('/transaction?kind=expense')} style={{ flex: 1 }} /><Button label="Income" icon="add" kind="panel" onPress={go('/transaction?kind=income')} style={{ flex: 1 }} /></>
            : <><Button label={`Plan ${MONTHS[ym.month - 1]}`} kind="gold" onPress={() => { set({ ym }); router.push('/plan-edit'); }} style={{ flex: 1 }} /><Button label="Expense" icon="remove" kind="panel" onPress={go('/transaction?kind=expense')} style={{ flex: 1 }} /></>}
        </View>
      </View>
    }>
      {older ? (
        <Notice>
          <Txt v="strong">Older records found</Txt>
          <Txt v="small">{`${older.income} income, ${older.expenses} expenses and ${older.investments} investments from an earlier version are on this phone but not showing. Add them?`}</Txt>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <Button label="Add them" onPress={merge} busy={merging} style={{ flex: 1 }} />
            <Button label="Not needed" kind="quiet" onPress={() => { set({ older: null }); setSettings({ olderRecordsDone: true }); }} style={{ flex: 1 }} />
          </View>
        </Notice>
      ) : null}
      {recorded ? (
        <Notice>
          <Txt v="small">{recorded === 1 ? '1 regular item fell due and was recorded.' : `${recorded} regular items fell due and were recorded.`}</Txt>
          <View style={{ flexDirection: 'row', gap: space.xl }}><LinkButton label="See them" onPress={() => { set({ recorded: 0 }); router.push('/money'); }} /><LinkButton label="Dismiss" onPress={() => set({ recorded: 0 })} /></View>
        </Notice>
      ) : null}

      {backup ? (
        <Notice>
          <Txt v="strong">{backup.days === null ? 'Not backed up yet' : `Last backup: ${backup.days} days ago`}</Txt>
          <Txt v="small">Your records are only on this phone. If it is lost or broken, anything not backed up goes with it.</Txt>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <Button label={canSaveToFolder ? 'Back up now' : 'Download backup'} onPress={backUpNow} busy={backing} style={{ flex: 1 }} />
            <Button label="Later" kind="quiet" onPress={() => setSettings({ backupSnooze: addDays(now, 3) })} style={{ flex: 1 }} />
          </View>
        </Notice>
      ) : null}

      <Section title="Net worth">
        <View>
          <Money n={net.total} v="title" fit />
          {change !== null ? <Txt v="small" tone={change > 0 ? 'good' : change < 0 ? 'bad' : 'muted'}>{change === 0 ? 'No change this month' : `${change > 0 ? 'Up' : 'Down'} ${money(Math.abs(change), currency)} since ${dateLabel(lastEnd)}`}</Txt> : null}
        </View>
        <TrendLine data={history} color={t.slots[0]} />
        <List>
          <Row title="Cash" detail={net.cash === null ? 'Enter what you have now, to count it' : 'Bank and wallet'} right={net.cash === null ? 'Not set' : money(net.cash, currency)} rightTone={net.cash === null ? 'link' : undefined} onPress={go('/cash')} />
          <Row title="Investments" right={money(net.investments, currency)} onPress={go('/wealth')} />
          {s.goals.length ? <Row title="Savings goals" right={money(net.savings, currency)} onPress={go('/wealth')} /> : null}
          {net.owedToMe ? <Row title="Owed to you" right={money(net.owedToMe, currency)} onPress={go('/debts')} /> : null}
          <Row title="You owe" right={money(-net.iOwe, currency)} rightTone={net.iOwe ? 'bad' : undefined} onPress={go('/debts')} />
        </List>
      </Section>

      <Section title="Coming up" action="Regular items" onAction={go('/recurring')}>
        {soon.length ? (
          <List>{soon.map((u) => <Row key={u.key} title={u.title} detail={u.detail} right={money(u.kind === 'in' ? u.amount : -u.amount, currency, { sign: true })} rightDetail={dueLabel(u.date, now)} detailTone={u.date < now ? 'bad' : 'muted'} onPress={go(u.href as Href)} />)}</List>
        ) : <Txt tone="muted">Nothing due. Add rent, data or a salary as a regular item and it will be recorded for you on the day.</Txt>}
      </Section>
    </Page>
  );
}
