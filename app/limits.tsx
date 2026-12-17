import { router } from 'expo-router';
import { useState } from 'react';
import { AmountField, Button, MonthSwitch, Page, TopBar, Txt } from '@/components/ui';
import { monthLabel, shiftYM, type YM } from '@/lib/core/dates';
import { inPeriod } from '@/lib/core/derive';
import { money, parseAmount, sum, toInput } from '@/lib/core/money';
import { setLimit } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function Limits() {
  const { ym, set } = useApp();
  return <Form key={`${ym.year}-${ym.month}`} ym={ym} onMonth={(n) => set({ ym: n })} />;
}
function Form({ ym, onMonth }: { ym: YM; onMonth: (ym: YM) => void }) {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const of = (m: YM) => Object.fromEntries(s.limits.filter((l) => l.month === m.month && l.year === m.year).map((l) => [l.categoryId, toInput(l.amount)]));
  const last = of(shiftYM(ym, -1));
  const [v, setV] = useState<Record<number, string>>(() => of(ym));
  const empty = !Object.values(v).some(Boolean);
  async function save() {
    await write(async (db) => { for (const c of s.categories) await setLimit(db, c.id, ym.month, ym.year, parseAmount(v[c.id] ?? '')); });
    router.back();
  }
  return (
    <Page keyboard gap={16} top={<TopBar title="Category limits"><MonthSwitch ym={ym} onChange={onMonth} /></TopBar>} footer={<Button label="Save limits" onPress={save} />}>
      <Txt tone="muted">Leave a category empty for no limit.</Txt>
      {empty && Object.keys(last).length ? <Button label={`Copy limits from ${monthLabel(shiftYM(ym, -1))}`} kind="quiet" onPress={() => setV(last)} /> : null}
      {s.categories.map((c) => <AmountField key={c.id} label={c.name} value={v[c.id] ?? ''} onChange={(x) => setV({ ...v, [c.id]: x })} hint={`Spent so far: ${money(sum(s.expenses.filter((e) => e.categoryId === c.id && inPeriod(e.date, ym)).map((e) => e.amount)), currency)}`} />)}
    </Page>
  );
}
