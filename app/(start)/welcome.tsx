import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Band, Mark, Steps } from '@/components/figures';
import { Button, Choice, Dot, Field, IconButton, LinkButton, Page, TopBar, Txt, useTheme, Wrap } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { radius, space } from '@/lib/app/theme';
import { restoreFromFile } from '@/lib/export/backup';
import { useApp } from '@/stores/app';

const PAGES = [
  { title: 'Give every\nnaira a job', body: 'On payday, split your salary across needs, giving, family, debt, savings and investments until nothing is left over.' },
  { title: 'Know what is\nleft to spend', body: 'Record what you spend and see how much you can still use today, not just at month end.' },
  { title: 'Owe less,\nown more', body: 'Watch your debts go down and your stocks, mutual funds and savings go up, in one net worth.' },
  { title: 'It stays on\nthis phone', body: 'No account, no server. Your records live here behind a PIN. Reports and backups leave only when you send them.' },
];

export default function Welcome() {
  const t = useTheme(), inset = useSafeAreaInsets();
  const setSettings = useApp((s) => s.setSettings);
  const [at, setAt] = useState(0);
  const [name, setName] = useState(''), [symbol, setSymbol] = useState('₦');
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);

  async function start() {
    if (!name.trim()) return setError('Enter the name you want to see in the app.');
    setBusy(true);
    await setSettings({ userName: name.trim(), currencySymbol: symbol.trim() || '₦', onboardingDone: true });
  }
  async function restore() {
    try { await restoreFromFile(); } catch (e) { tell('Could not restore', e instanceof Error ? e.message : String(e)); }
  }

  if (at >= PAGES.length) {
    return (
      <Page keyboard top={<TopBar title="About you" onBack={() => setAt(PAGES.length - 1)} />} footer={<Button label="Continue" onPress={start} busy={busy} />}>
        <Field label="What should we call you?" value={name} onChangeText={(s) => { setName(s); setError(null); }} error={error} autoCapitalize="words" autoFocus />
        <View style={{ gap: space.s }}>
          <Txt v="strong">Currency</Txt>
          <Wrap>{['₦', '$', '£', '€', 'GH₵', 'KSh'].map((c) => <Choice key={c} label={c} on={symbol === c} onPress={() => setSymbol(c)} />)}</Wrap>
          <Txt v="small" tone="muted">You can change both later in Settings.</Txt>
        </View>
      </Page>
    );
  }
  const p = PAGES[at], last = at === PAGES.length - 1;
  const art = [<Split key={0} />, <Left key={1} />, <Worth key={2} />, <Locked key={3} />][at];
  return (
    <View style={{ flex: 1, backgroundColor: t.panel, paddingTop: inset.top + space.l, paddingBottom: inset.bottom + space.xl, paddingHorizontal: space.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
        <View style={{ flex: 1 }}><Mark size={36} stem={t.onPanel} bar={t.gold} /></View>
        {last ? null : <LinkButton onPanel label="Skip" onPress={() => setAt(PAGES.length)} />}
      </View>
      <View style={{ flex: 1, justifyContent: 'center', paddingVertical: space.xl }}>{art}</View>
      <View style={{ gap: space.m, minHeight: 190 }}>
        <Txt v="display" tone="onPanel">{p.title}</Txt>
        <Txt tone="onPanelMuted">{p.body}</Txt>
      </View>
      <View style={{ gap: space.l, marginTop: space.l }}>
        <Steps n={PAGES.length} at={at} on={t.gold} off={t.panelTrack} />
        <View style={{ flexDirection: 'row', gap: space.m }}>
          {at ? <IconButton name="arrow-back" label="Back" color={t.onPanel} onPress={() => setAt(at - 1)} /> : null}
          <Button label={last ? 'Set up NoraWealth' : 'Next'} kind="gold" onPress={() => setAt(at + 1)} style={{ flex: 1 }} />
        </View>
        <View style={{ alignItems: 'center' }}><LinkButton onPanel label="Restore from a backup file" onPress={restore} /></View>
      </View>
    </View>
  );
}

// Small live pieces of the app itself, with example figures.
function Sheet({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <View style={{ backgroundColor: t.panelRaised, borderRadius: radius.panel, padding: space.l, gap: space.m }}>{children}</View>;
}
function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>{color ? <Dot color={color} /> : null}<View style={{ flex: 1 }}><Txt tone="onPanel">{label}</Txt></View><Txt v="strong" tone="onPanel">{value}</Txt></View>;
}
function Split() {
  const t = useTheme(), c = t.panelSlots;
  const rows: [string, number, string][] = [['Needs', 40, c[0]], ['Giving', 10, c[1]], ['Family', 12, c[2]], ['Debt', 10, c[3]], ['Savings', 13, c[4]], ['Investments', 15, c[5]]];
  return <Sheet><Txt tone="onPanelMuted">Example salary</Txt><Band height={44} track={t.panelTrack} label="A salary split into six shares" parts={rows.map(([k, v, color]) => ({ key: k, value: v, color }))} /><View style={{ gap: space.s }}>{rows.map(([k, v, color]) => <Line key={k} label={k} value={`${v}%`} color={color} />)}</View></Sheet>;
}
function Left() {
  const t = useTheme(), c = t.panelSlots;
  return <Sheet><Txt tone="onPanelMuted">Left to spend</Txt><Txt v="display" tone="onPanel">₦64,500</Txt><Txt tone="onPanelMuted">₦4,300 a day for the next 15 days</Txt><Band height={32} track={t.panelTrack} label="Spending so far" parts={[{ key: 1, value: 60, color: c[0], used: 0.7 }, { key: 2, value: 18, color: c[1], used: 1 }, { key: 3, value: 22, color: c[2], used: 0.4 }]} /></Sheet>;
}
function Worth() {
  const t = useTheme(), c = t.panelSlots;
  return <Sheet><Line label="You owe" value="₦150,000" color={c[3]} /><Band height={20} track={t.panelTrack} label="Debt repaid" parts={[{ key: 1, value: 1, color: c[3], used: 0.55 }]} /><View style={{ height: space.s }} /><Line label="Stocks and funds" value="₦462,250" color={c[5]} /><Line label="Savings goals" value="₦450,000" color={c[4]} /><Line label="Net worth" value="₦762,250" /></Sheet>;
}
function Locked() {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.xl }}>
      <Mark size={132} stem={t.onPanel} bar={t.gold} />
      <View style={{ flexDirection: 'row', gap: space.l }}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 40, height: 10, transform: [{ skewX: '31deg' }], backgroundColor: i < 3 ? t.gold : t.panelTrack }} />)}</View>
    </View>
  );
}
