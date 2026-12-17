import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AmountField, Button, DateField, Field, Page, Segmented, Toggle, TopBar, Txt } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { addMonths, today, type ISODate } from '@/lib/core/dates';
import type { InterestKind } from '@/lib/core/debts';
import { money, parseAmount, toInput } from '@/lib/core/money';
import { insert, update } from '@/lib/db/repo';
import type { Debt } from '@/lib/db/types';
import { useApp, useCurrency, useSnap } from '@/stores/app';

export default function DebtEdit() {
  const s = useSnap(), currency = useCurrency(), write = useApp((x) => x.write);
  const p = useLocalSearchParams<{ id?: string }>();
  const d = p.id ? s.debts.find((x) => x.id === Number(p.id)) : undefined;
  const [direction, setDirection] = useState<Debt['direction']>(d?.direction ?? 'owe');
  const [name, setName] = useState(d?.name ?? ''), [principal, setPrincipal] = useState(toInput(d?.principal)), [startDate, setStart] = useState(d?.startDate ?? today());
  const [interest, setInterest] = useState<InterestKind>(d?.interest ?? 'none'), [rate, setRate] = useState(toInput(d?.rate, 4)), [per, setPer] = useState<'month' | 'year'>('month');
  const [payment, setPayment] = useState(toInput(d?.payment)), [payDay, setPayDay] = useState(d?.payDay ? String(d.payDay) : ''), [dueDate, setDue] = useState<ISODate | null>(d?.dueDate ?? null);
  const [cashMoved, setCash] = useState(d?.cashMoved ?? true), [notes, setNotes] = useState(d?.notes ?? '');
  const [error, setError] = useState<{ name?: string; principal?: string; rate?: string; payDay?: string }>({});
  const owe = direction === 'owe', amount = parseAmount(principal) ?? 0, r = parseAmount(rate) ?? 0;

  async function save() {
    const day = payDay ? Number(payDay) : null;
    const e = {
      name: name.trim() ? undefined : owe ? 'Say who you owe.' : 'Say who owes you.', principal: amount > 0 ? undefined : 'Enter an amount above zero.',
      rate: interest !== 'none' && !(r > 0) ? 'Enter the interest rate.' : undefined, payDay: day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31) ? 'Enter a day from 1 to 31.' : undefined,
    };
    setError(e);
    if (e.name || e.principal || e.rate || e.payDay) return;
    const data = { direction, name: name.trim(), principal: amount, startDate, interest, rate: interest === 'none' ? 0 : interest === 'monthly' && per === 'year' ? r / 12 : r, payment: parseAmount(payment) ?? 0, payDay: day, dueDate, cashMoved, notes: notes.trim() || null };
    try {
      await write<unknown>((db) => (d ? update(db, 'debts', d.id, data) : insert(db, 'debts', data)));
      router.back();
    } catch (err) { tell('Could not save', String(err)); }
  }
  return (
    <Page keyboard top={<TopBar title={d ? 'Edit debt' : 'Add a debt'} />} footer={<Button label={d ? 'Save changes' : 'Add debt'} onPress={save} />}>
      <Segmented<Debt['direction']> value={direction} onChange={setDirection} options={[{ value: 'owe', label: 'I owe' }, { value: 'owed', label: 'Owed to me' }]} />
      <Field label={owe ? 'Who you owe' : 'Who owes you'} value={name} onChangeText={setName} error={error.name} placeholder={owe ? 'For example, Staff cooperative' : 'For example, a friend'} />
      <AmountField label={owe ? 'Amount borrowed' : 'Amount lent'} value={principal} onChange={setPrincipal} error={error.principal} hint={d ? undefined : 'For a debt already part paid, enter what is left and use today’s date.'} />
      <DateField label="Date" value={startDate} onChange={setStart} />
      <Toggle label={owe ? 'The money came into my cash' : 'The money came from my cash'} detail={owe ? 'Turn off for goods bought on credit' : 'Turn off for work or goods not yet paid for'} value={cashMoved} onChange={setCash} />
      <View style={{ gap: 8 }}>
        <Txt v="strong">Interest</Txt>
        <Segmented<InterestKind> value={interest} onChange={setInterest} options={[{ value: 'none', label: 'None' }, { value: 'once', label: 'One-time' }, { value: 'monthly', label: 'Monthly' }]} />
        {interest === 'once' ? <AmountField plain suffix="%" value={rate} onChange={setRate} error={error.rate} accessibilityLabel="Interest rate" hint={amount && r ? `Adds ${money((amount * r) / 100, currency)} once. Total to pay: ${money(amount + (amount * r) / 100, currency)}.` : 'A flat charge on the amount, such as a cooperative loan at 10%.'} /> : null}
        {interest === 'monthly' ? (
          <>
            <Segmented value={per} onChange={setPer} options={[{ value: 'month', label: '% a month' }, { value: 'year', label: '% a year' }]} />
            <AmountField plain suffix="%" decimals={4} value={rate} onChange={setRate} error={error.rate} accessibilityLabel="Interest rate" hint="Charged each month on what is still owed, such as a bank loan." />
          </>
        ) : null}
      </View>
      <AmountField label="Monthly payment (optional)" value={payment} onChange={setPayment} hint="Used to work out when it clears." />
      <Field label="Day of the month it is due (optional)" value={payDay} onChangeText={(x) => setPayDay(x.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" error={error.payDay} placeholder="For example, 25" />
      {payDay ? null : <DateField label="Or one due date (optional)" value={dueDate} onChange={setDue} max={addMonths(today(), 360)} optional={() => setDue(null)} />}
      <Field label="Note (optional)" value={notes} onChangeText={setNotes} />
    </Page>
  );
}
