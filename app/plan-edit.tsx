import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Band } from '@/components/figures';
import { AmountField, Button, Dot, LinkButton, Notice, Page, Toggle, TopBar, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { radius, space } from '@/lib/app/theme';
import { allocate, type ShareMode } from '@/lib/core/allocation';
import { MONTHS, currentYM, monthLabel, monthStart, today, ymKey } from '@/lib/core/dates';
import { planFor, previousPlan, sharesOf } from '@/lib/core/derive';
import { money, parseAmount, pct, toInput } from '@/lib/core/money';
import { saveIncome, savePlan } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function PlanEdit() {
  const t = useTheme(), s = useSnap(), currency = useCurrency();
  const { ym, write } = useApp();
  const own = planFor(s, ym), from = own ?? previousPlan(s, ym);
  const hasIncome = s.income.some((i) => i.month === ym.month && i.year === ym.year);
  const canRecord = !hasIncome && ymKey(ym) <= ymKey(currentYM());
  const [salary, setSalary] = useState(toInput(from?.salary));
  const [shares, setShares] = useState<Record<number, { mode: ShareMode; text: string }>>(() => {
    const prior = from ? sharesOf(s, from) : [];
    return Object.fromEntries(s.buckets.map((b) => { const p = prior.find((x) => x.bucketId === b.id); return [b.id, { mode: p?.mode ?? 'fixed', text: toInput(p?.value) }]; }));
  });
  const [record, setRecord] = useState(canRecord);
  const [busy, setBusy] = useState(false);

  const pay = parseAmount(salary) ?? 0;
  const share = (id: number) => shares[id] ?? { mode: 'fixed' as ShareMode, text: '' };
  const list = s.buckets.map((b) => ({ bucketId: b.id, mode: share(b.id).mode, value: parseAmount(share(b.id).text) ?? 0 })).filter((x) => x.value > 0);
  const a = allocate(pay, list);

  async function save() {
    if (pay <= 0) return tell('Enter your salary first');
    setBusy(true);
    try {
      await write(async (db) => {
        await savePlan(db, { ...ym, salary: pay, shares: list });
        if (record && canRecord) {
          const now = today(), start = monthStart(ym);
          await saveIncome(db, null, { amount: pay, source: 'Salary', date: now.slice(0, 7) === start.slice(0, 7) ? now : start, notes: null });
        }
      });
      router.back();
    } catch (e) { tell('Could not save the plan', String(e)); setBusy(false); }
  }

  return (
    <Page keyboard top={<TopBar title={`Plan ${monthLabel(ym)}`} />} footer={
      <>
        <Band height={20} track={t.track} label="Salary split so far" parts={[...s.buckets.map((b) => ({ key: b.id, value: a.amounts[b.id] ?? 0, color: t.slots[b.slot % 8] })), { key: 'left', value: Math.max(0, a.left), color: t.track }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
          <View style={{ flex: 1 }}>
            <Txt v="small" tone="muted">{a.left < 0 ? 'More than your salary by' : 'Left to allocate'}</Txt>
            <Txt v="heading" tone={a.left < 0 ? 'bad' : a.left === 0 && pay > 0 ? 'good' : 'ink'} fit>{money(Math.abs(a.left), currency)}</Txt>
          </View>
          <Button label="Save plan" onPress={save} busy={busy} disabled={pay <= 0} />
        </View>
      </>
    }>
      {!own && from ? <Notice>{`Started from your ${MONTHS[from.month - 1]} ${from.year} plan.`}</Notice> : null}
      <AmountField label="Salary" value={salary} onChange={setSalary} autoFocus={!from} />
      {canRecord ? <Toggle label="Record it as income too" detail={`Adds it to ${MONTHS[ym.month - 1]}, where nothing has come in yet`} value={record} onChange={setRecord} /> : null}
      <View style={{ gap: space.l }}>
        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Txt v="heading">Split it</Txt><LinkButton label="Edit buckets" onPress={() => router.push('/buckets')} /></View>
          <Txt v="small" tone="muted">{`Fixed amounts come off first. Percentages share the ${money(a.remainder, currency)} that remains.`}</Txt>
        </View>
        {s.buckets.map((b) => {
          const v = share(b.id), put = (p: Partial<typeof v>) => setShares((x) => ({ ...x, [b.id]: { ...v, ...p } }));
          return (
            <View key={b.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <Dot color={t.slots[b.slot % 8]} /><View style={{ flex: 1 }}><Txt v="strong">{b.name}</Txt></View>
                {v.mode === 'percent' && (parseAmount(v.text) ?? 0) > 0 ? <Txt v="small" tone="muted">{money(a.amounts[b.id] ?? 0, currency)}</Txt> : v.mode === 'fixed' && pay > 0 && (parseAmount(v.text) ?? 0) > 0 ? <Txt v="small" tone="muted">{`${pct(((a.amounts[b.id] ?? 0) / pay) * 100)} of salary`}</Txt> : null}
              </View>
              <View style={{ flexDirection: 'row', gap: space.s }}>
                <View style={{ flex: 1 }}><AmountField plain={v.mode === 'percent'} suffix={v.mode === 'percent' ? '%' : undefined} value={v.text} onChange={(text) => put({ text })} accessibilityLabel={`${b.name} ${v.mode === 'percent' ? 'percentage' : 'amount'}`} /></View>
                <View style={{ flexDirection: 'row', backgroundColor: t.track, borderRadius: radius.control, padding: 3 }}>
                  {(['fixed', 'percent'] as const).map((m) => (
                    <Pressable key={m} accessibilityRole="radio" aria-checked={v.mode === m} accessibilityState={{ checked: v.mode === m }} accessibilityLabel={`${b.name}: ${m === 'fixed' ? 'fixed amount' : 'percentage'}`} onPress={() => v.mode !== m && put({ mode: m, text: '' })} style={{ width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control - 3, backgroundColor: v.mode === m ? t.surface : 'transparent' }}>
                      <Txt v="strong" tone={v.mode === m ? 'ink' : 'muted'}>{m === 'fixed' ? currency : '%'}</Txt>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          );
        })}
        {a.percentTotal > 100 ? <Notice tone="bad">{`Your percentages add up to ${pct(a.percentTotal)}. Keep them at 100% or less.`}</Notice> : null}
      </View>
    </Page>
  );
}
