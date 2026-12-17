import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Band, Steps } from '@/components/figures';
import { AmountField, Button, Choice, Dot, Field, IconButton, LinkButton, List, Notice, Page, Row, Segmented, Toggle, TopBar, Txt, useTheme, Wrap } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { canUnlockWithPhone } from '@/lib/app/pin';
import { allowReminders } from '@/lib/app/reminders';
import { radius, space } from '@/lib/app/theme';
import { allocate, type ShareMode } from '@/lib/core/allocation';
import { currentYM, MONTHS } from '@/lib/core/dates';
import { money, parseAmount, r2, sum } from '@/lib/core/money';
import { saveSetup, type SetupDraft } from '@/lib/db/repo';
import { useApp, useCurrency, useSnap } from '@/stores/app';

const STEPS = ['salary', 'split', 'cash', 'bills', 'debts', 'wealth', 'phone', 'done'] as const;
/** A starting point only. Every share can be changed on the same screen. */
const SUGGESTED: Record<string, string> = { Needs: '50', Giving: '10', Family: '10', Debt: '10', Savings: '10', Investments: '10' };
const toDay = (s: string) => { const n = Number(s); return s && Number.isInteger(n) && n >= 1 && n <= 31 ? n : null; };
const num = (s: string) => parseAmount(s) ?? 0;

export default function Setup() {
  const t = useTheme(), currency = useCurrency(), s = useSnap();
  const { settings, setSettings, write } = useApp();
  const m = (n: number) => money(n, currency);
  const month = MONTHS[currentYM().month - 1];
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  /** Something is typed in an add form but not added yet. */
  const [typed, setTyped] = useState(false);

  const [salary, setSalary] = useState(''), [payDay, setPayDay] = useState(''), [received, setReceived] = useState(true);
  const [shares, setShares] = useState<Record<number, { mode: ShareMode; text: string }>>({});
  const [cash, setCash] = useState('');
  const [bills, setBills] = useState<SetupDraft['bills']>([]);
  const [debts, setDebts] = useState<SetupDraft['debts']>([]);
  const [holdings, setHoldings] = useState<SetupDraft['holdings']>([]);

  const pay = num(salary), day = toDay(payDay);
  const share = (id: number) => shares[id] ?? { mode: 'percent' as ShareMode, text: '' };
  const list = s.buckets.map((b) => ({ bucketId: b.id, mode: share(b.id).mode, value: num(share(b.id).text) })).filter((x) => x.value > 0);
  const a = allocate(pay, list);

  // Without a salary there is nothing to split, so that step is passed over both ways.
  const move = (by: 1 | -1) => { setError(null); setTyped(false); setAt((i) => { const n = i + by; return STEPS[n] === 'split' && pay <= 0 ? n + by : n; }); };
  async function next() {
    if (typed && !(await ask('This one is not added yet', 'You typed some details but did not add them. Go back to add them, or continue without them.', 'Continue without it'))) return;
    if (step === 'salary' && payDay && !day) return setError('Enter a day from 1 to 31.');
    move(1);
  }
  async function finish() {
    setBusy(true);
    try {
      await write((db) => saveSetup(db, { salary: pay, payDay: day, salaryReceived: received, shares: list, cash: parseAmount(cash), bills, debts, holdings }));
    } catch (e) { tell('Could not save your setup', e instanceof Error ? e.message : String(e)); setBusy(false); }
  }
  async function skipAll() {
    if (await ask('Skip the rest?', 'You can enter all of this later from inside the app. What you typed here will not be saved.', 'Skip setup')) await setSettings({ setupDone: true });
  }

  const owe = sum(debts.filter((d) => d.direction === 'owe').map((d) => d.amount)), owed = sum(debts.filter((d) => d.direction === 'owed').map((d) => d.amount));
  const invested = sum(holdings.map((h) => (h.assetType === 'stock' ? r2(h.units * h.now) : h.now)));
  const filled = { salary: pay > 0, split: list.length > 0, cash: parseAmount(cash) !== null, bills: bills.length > 0, debts: debts.length > 0, wealth: holdings.length > 0, phone: true, done: true }[step];

  return (
    <Page keyboard key={step} top={
      <TopBar title={TITLES[step]} back={at > 0} onBack={() => move(-1)} right={step === 'done' ? null : <LinkButton label="Skip setup" onPress={skipAll} />}>
        <View style={{ paddingBottom: space.s }}><Steps n={STEPS.length} at={at} on={t.slots[0]} off={t.track} /></View>
      </TopBar>
    } footer={
      <>
        {step === 'split' ? (
          <>
            <Band height={20} track={t.track} label="Salary split so far" parts={[...s.buckets.map((b) => ({ key: b.id, value: a.amounts[b.id] ?? 0, color: t.slots[b.slot % 8] })), { key: 'left', value: Math.max(0, a.left), color: t.track }]} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt tone="muted">{a.left < 0 ? 'More than your salary by' : 'Left to allocate'}</Txt><Txt v="strong" tone={a.left < 0 ? 'bad' : a.left === 0 ? 'good' : 'ink'}>{m(Math.abs(a.left))}</Txt></View>
          </>
        ) : null}
        {step === 'done' ? <Button label="Go to Home" onPress={finish} busy={busy} /> : <Button label={filled ? 'Continue' : 'Skip this step'} kind={filled ? 'primary' : 'quiet'} onPress={next} />}
      </>
    }>
      {step === 'salary' ? (
        <>
          <Txt>{`Hello ${settings.userName}. Start with what you are paid each month, after tax and deductions.`}</Txt>
          <AmountField label="Monthly salary" value={salary} onChange={setSalary} autoFocus />
          <Field label="Day you are usually paid (optional)" value={payDay} onChangeText={(x) => { setPayDay(x.replace(/\D/g, '').slice(0, 2)); setError(null); }} keyboardType="number-pad" placeholder="For example, 25" error={error} hint="Your salary will then be recorded for you on that day." />
          <Toggle label={`I have had my ${month} salary`} detail={`Adds it to ${month} as income`} value={received} onChange={setReceived} />
        </>
      ) : null}

      {step === 'split' ? (
        <>
          <Txt>{`Share out ${m(pay)}. Fixed amounts come off first, then percentages share the rest.`}</Txt>
          {list.length ? null : <Button label="Start from a suggestion" kind="quiet" onPress={() => setShares(Object.fromEntries(s.buckets.map((b) => [b.id, { mode: 'percent' as ShareMode, text: SUGGESTED[b.name] ?? '' }])))} />}
          {s.buckets.map((b) => {
            const v = share(b.id), put = (p: Partial<typeof v>) => setShares((x) => ({ ...x, [b.id]: { ...v, ...p } }));
            return (
              <View key={b.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><Dot color={t.slots[b.slot % 8]} /><View style={{ flex: 1 }}><Txt v="strong">{b.name}</Txt></View>{num(v.text) ? <Txt v="small" tone="muted">{m(a.amounts[b.id] ?? 0)}</Txt> : null}</View>
                <View style={{ flexDirection: 'row', gap: space.s }}>
                  <View style={{ flex: 1 }}><AmountField plain={v.mode === 'percent'} suffix={v.mode === 'percent' ? '%' : undefined} value={v.text} onChange={(text) => put({ text })} accessibilityLabel={`${b.name} ${v.mode === 'percent' ? 'percentage' : 'amount'}`} /></View>
                  <View style={{ flexDirection: 'row', backgroundColor: t.track, borderRadius: radius.control, padding: 3 }}>
                    {(['fixed', 'percent'] as const).map((k) => <Pressable key={k} accessibilityRole="radio" aria-checked={v.mode === k} accessibilityLabel={`${b.name}: ${k === 'fixed' ? 'fixed amount' : 'percentage'}`} onPress={() => v.mode !== k && put({ mode: k, text: '' })} style={{ width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control - 3, backgroundColor: v.mode === k ? t.surface : 'transparent' }}><Txt v="strong" tone={v.mode === k ? 'ink' : 'muted'}>{k === 'fixed' ? currency : '%'}</Txt></Pressable>)}
                  </View>
                </View>
              </View>
            );
          })}
        </>
      ) : null}

      {step === 'cash' ? (
        <>
          <Txt>Add up what is in your bank accounts and wallet right now. From then on, everything you record moves this balance for you.</Txt>
          <AmountField label="What you have right now" value={cash} onChange={setCash} autoFocus hint={received && pay > 0 ? `Include what is left of your ${month} salary.` : undefined} />
        </>
      ) : null}

      {step === 'bills' ? (
        <>
          <Txt>Rent, data, tithe, subscriptions: anything you pay every month. They are recorded for you on the day.</Txt>
          <Added rows={bills.map((b) => ({ title: b.title, detail: `Every month on day ${b.day}`, right: m(b.amount) }))} onRemove={(i) => setBills(bills.filter((_, k) => k !== i))} />
          <BillForm onTyped={setTyped} key={bills.length} onAdd={(b) => setBills([...bills, b])} />
        </>
      ) : null}

      {step === 'debts' ? (
        <>
          <Txt>Enter what is still left to pay today. Interest can be added later from the Debts tab.</Txt>
          <Added rows={debts.map((d) => ({ title: d.name, detail: `${d.direction === 'owe' ? 'You owe' : 'Owed to you'}${d.payment ? `, ${m(d.payment)} a month` : ''}`, right: m(d.amount) }))} onRemove={(i) => setDebts(debts.filter((_, k) => k !== i))} />
          <DebtForm onTyped={setTyped} key={debts.length} onAdd={(d) => setDebts([...debts, d])} />
        </>
      ) : null}

      {step === 'wealth' ? (
        <>
          <Txt>Add the stocks and mutual funds you already hold.</Txt>
          <Added rows={holdings.map((h) => ({ title: h.name, detail: h.assetType === 'stock' ? `${h.units} units` : 'Mutual fund', right: m(h.assetType === 'stock' ? r2(h.units * h.now) : h.now) }))} onRemove={(i) => setHoldings(holdings.filter((_, k) => k !== i))} />
          <HoldingForm onTyped={setTyped} key={holdings.length} onAdd={(h) => setHoldings([...holdings, h])} />
        </>
      ) : null}

      {step === 'phone' ? (
        <>
          <Txt>Two things that make it easier to keep going. Both can be changed in Settings.</Txt>
          <Toggle label="Unlock with fingerprint" detail="Or your phone’s own screen lock. Your PIN still works" value={settings.phoneUnlock} onChange={async (v) => { if (!v || (await canUnlockWithPhone())) await setSettings({ phoneUnlock: v }); }} />
          <Toggle label="Remind me on due days" detail="At 8 in the morning, for debts and regular items" value={settings.reminders} onChange={async (v) => { if (!v || (await allowReminders())) await setSettings({ reminders: v }); else tell('Reminders are blocked', 'Allow notifications for NoraWealth in your phone’s settings, then switch this on.'); }} />
        </>
      ) : null}

      {step === 'done' ? (
        <>
          <View style={{ gap: space.xs }}>
            <Txt tone="muted">Your net worth today</Txt>
            <Txt v="display" fit>{m(r2(num(cash) + invested + owed - owe))}</Txt>
          </View>
          <List>
            <Row title={`${month} plan`} right={pay > 0 && list.length ? m(pay) : 'Not set'} detail={pay > 0 && list.length ? (a.left > 0 ? `${m(a.left)} has no job yet` : a.left < 0 ? `${m(-a.left)} over your salary` : 'Every naira has a job') : undefined} />
            <Row title="Cash" right={parseAmount(cash) === null ? 'Not set' : m(num(cash))} />
            <Row title="Investments" right={m(invested)} />
            {owed ? <Row title="Owed to you" right={m(owed)} /> : null}
            <Row title="You owe" right={m(-owe)} rightTone={owe ? 'bad' : undefined} />
            <Row title="Regular payments" right={bills.length ? `${bills.length} set` : 'None'} />
          </List>
          <Notice>Your records are only on this phone. Make a backup now and then from Settings, and keep it somewhere else.</Notice>
        </>
      ) : null}
    </Page>
  );
}

const TITLES: Record<(typeof STEPS)[number], string> = { salary: 'Your salary', split: 'Split it', cash: 'Cash you have', bills: 'Regular payments', debts: 'Debts', wealth: 'Investments', phone: 'Make it easy', done: 'You are ready' };

function Added({ rows, onRemove }: { rows: { title: string; detail: string; right: string }[]; onRemove: (i: number) => void }) {
  const t = useTheme();
  if (!rows.length) return null;
  return <List>{rows.map((r, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Row {...r} /></View><IconButton name="close" label={`Remove ${r.title}`} color={t.muted} onPress={() => onRemove(i)} /></View>)}</List>;
}
/** A boxed mini form. It is remounted after each add, so it always starts empty. */
function Form({ children, onAdd, label, error }: { children: ReactNode; onAdd: () => void; label: string; error: string | null }) {
  const t = useTheme();
  return <View style={{ backgroundColor: t.surface, borderRadius: radius.panel, padding: space.l, gap: space.l }}>{children}{error ? <Notice tone="bad">{error}</Notice> : null}<Button label={label} icon="add" kind="quiet" onPress={onAdd} /></View>;
}
const DayField = ({ value, onChange, label }: { value: string; onChange: (s: string) => void; label: string }) => <Field label={label} value={value} onChangeText={(x) => onChange(x.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="1 to 31" />;

function BillForm({ onAdd, onTyped }: { onAdd: (b: SetupDraft['bills'][number]) => void; onTyped: (v: boolean) => void }) {
  const s = useSnap(), t = useTheme();
  const [title, setTitle] = useState(''), [amount, setAmount] = useState(''), [day, setDay] = useState(''), [categoryId, setCategory] = useState(s.categories[0]?.id ?? 1), [error, setError] = useState<string | null>(null);
  const some = !!(title || amount || day);
  useEffect(() => onTyped(some), [some, onTyped]);
  function add() {
    const d = toDay(day);
    if (!title.trim() || !num(amount) || !d) return setError('Enter a name, an amount and a day from 1 to 31.');
    onAdd({ title: title.trim(), amount: num(amount), categoryId, day: d });
  }
  return (
    <Form onAdd={add} label="Add payment" error={error}>
      <Field label="What for" value={title} onChangeText={setTitle} placeholder="For example, Rent" />
      <View style={{ flexDirection: 'row', gap: space.m }}><View style={{ flex: 3 }}><AmountField label="Amount" value={amount} onChange={setAmount} /></View><View style={{ flex: 2 }}><DayField label="Day due" value={day} onChange={setDay} /></View></View>
      <View style={{ gap: space.s }}><Txt v="strong">Category</Txt><Wrap>{s.categories.map((c) => <Choice key={c.id} label={c.name} color={t.slots[(s.buckets.find((b) => b.id === c.bucketId)?.slot ?? 0) % 8]} on={c.id === categoryId} onPress={() => setCategory(c.id)} />)}</Wrap></View>
    </Form>
  );
}
function DebtForm({ onAdd, onTyped }: { onAdd: (d: SetupDraft['debts'][number]) => void; onTyped: (v: boolean) => void }) {
  const [direction, setDirection] = useState<'owe' | 'owed'>('owe'), [name, setName] = useState(''), [amount, setAmount] = useState(''), [payment, setPayment] = useState(''), [day, setDay] = useState(''), [error, setError] = useState<string | null>(null);
  const some = !!(name || amount || payment || day);
  useEffect(() => onTyped(some), [some, onTyped]);
  function add() {
    if (!name.trim() || !num(amount)) return setError('Enter a name and how much is left.');
    if (day && !toDay(day)) return setError('Enter a day from 1 to 31, or leave it empty.');
    onAdd({ direction, name: name.trim(), amount: num(amount), payment: num(payment), payDay: toDay(day) });
  }
  return (
    <Form onAdd={add} label="Add debt" error={error}>
      <Segmented<'owe' | 'owed'> value={direction} onChange={setDirection} options={[{ value: 'owe', label: 'I owe' }, { value: 'owed', label: 'Owed to me' }]} />
      <Field label={direction === 'owe' ? 'Who you owe' : 'Who owes you'} value={name} onChangeText={setName} placeholder={direction === 'owe' ? 'For example, Staff cooperative' : 'For example, a friend'} />
      <AmountField label="Amount left" value={amount} onChange={setAmount} />
      <View style={{ flexDirection: 'row', gap: space.m }}><View style={{ flex: 3 }}><AmountField label="Paid monthly" value={payment} onChange={setPayment} /></View><View style={{ flex: 2 }}><DayField label="Day due" value={day} onChange={setDay} /></View></View>
    </Form>
  );
}
function HoldingForm({ onAdd, onTyped }: { onAdd: (h: SetupDraft['holdings'][number]) => void; onTyped: (v: boolean) => void }) {
  const [assetType, setType] = useState<'stock' | 'fund'>('stock'), [name, setName] = useState(''), [units, setUnits] = useState(''), [cost, setCost] = useState(''), [now, setNow] = useState(''), [error, setError] = useState<string | null>(null);
  const some = !!(name || units || cost || now);
  useEffect(() => onTyped(some), [some, onTyped]);
  const stock = assetType === 'stock';
  function add() {
    if (!name.trim() || (stock && !num(units)) || (!num(cost) && !num(now))) return setError(stock ? 'Enter the company, your units and a price.' : 'Enter the fund and what it is worth.');
    // Only one price known: use it for both, which shows no gain rather than a made-up one.
    onAdd({ assetType, name: name.trim(), units: stock ? num(units) : 0, cost: num(cost) || num(now), now: num(now) || num(cost) });
  }
  return (
    <Form onAdd={add} label="Add investment" error={error}>
      <Segmented<'stock' | 'fund'> value={assetType} onChange={(v) => { setType(v); setError(null); }} options={[{ value: 'stock', label: 'Stock' }, { value: 'fund', label: 'Mutual fund' }]} />
      <Field label={stock ? 'Company' : 'Fund name'} value={name} onChangeText={setName} placeholder={stock ? 'For example, Zenith Bank' : 'For example, Money market fund'} />
      {stock ? <AmountField plain decimals={4} label="Units" value={units} onChange={setUnits} /> : null}
      <View style={{ flexDirection: 'row', gap: space.m }}><View style={{ flex: 1 }}><AmountField decimals={stock ? 4 : 2} label={stock ? 'Average cost' : 'Put in so far'} value={cost} onChange={setCost} /></View><View style={{ flex: 1 }}><AmountField decimals={stock ? 4 : 2} label={stock ? 'Price now' : 'Worth now'} value={now} onChange={setNow} /></View></View>
    </Form>
  );
}
