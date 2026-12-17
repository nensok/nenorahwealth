import { useState } from 'react';
import { View } from 'react-native';
import { Band, MonthBars, Progress } from '@/components/figures';
import { Button, Dot, Empty, LinkButton, List, Money, Page, Row, Section, Segmented, Stepper, TopBar, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { space } from '@/lib/app/theme';
import { currentYM, dateLabel, MONTHS, monthLabel, shiftYM, ymKey, type YM } from '@/lib/core/dates';
import { money, pct } from '@/lib/core/money';
import { canSaveToFolder, exportExcel, exportPdf, type Where } from '@/lib/export/files';
import { asOfLabel, buildReport } from '@/lib/reports/build';
import { useCurrency, useSnap } from '@/stores/app';

type Kind = 'excel' | 'pdf';
export default function Reports() {
  const t = useTheme(), s = useSnap(), currency = useCurrency(), now = currentYM();
  const [span, setSpan] = useState<'month' | 'year'>('month');
  const [ym, setYM] = useState<YM>(now);
  const [file, setFile] = useState<Kind | null>(null);
  const [busy, setBusy] = useState<Where | null>(null);
  const year = span === 'year';
  const r = buildReport(s, { year: ym.year, month: year ? null : ym.month });
  const x = r.totals, n = r.netWorth, m = (v: number) => money(v, currency);

  async function make(where: Where) {
    setBusy(where);
    try {
      if (await (file === 'excel' ? exportExcel : exportPdf)(r, currency, where)) { setFile(null); if (where === 'save') tell('Saved', `${r.fileName}.${file === 'excel' ? 'xlsx' : 'pdf'} is in the folder you chose.`); }
    } catch (e) { tell('Could not make the file', e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  }
  const footer = r.empty ? null : file ? (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Txt v="strong">{`${r.title} as ${file === 'excel' ? 'Excel' : 'PDF'}`}</Txt><LinkButton label="Cancel" onPress={() => setFile(null)} /></View>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        {canSaveToFolder ? <Button label="Save to phone" onPress={() => make('save')} busy={busy === 'save'} disabled={!!busy} style={{ flex: 1 }} /> : null}
        <Button label={canSaveToFolder ? 'Share' : 'Download'} kind={canSaveToFolder ? 'quiet' : 'primary'} onPress={() => make('share')} busy={busy === 'share'} disabled={!!busy} style={{ flex: 1 }} />
      </View>
    </>
  ) : (
    <View style={{ flexDirection: 'row', gap: space.m }}><Button label="Excel" icon="table-chart" onPress={() => setFile('excel')} style={{ flex: 1 }} /><Button label="PDF" icon="picture-as-pdf" onPress={() => setFile('pdf')} style={{ flex: 1 }} /></View>
  );
  const out = [{ key: 'Spending', value: x.spending, color: t.slots[0] }, { key: 'Debt', value: x.debtPaid, color: t.slots[3] }, { key: 'Savings', value: Math.max(0, x.saved), color: t.slots[4] }, { key: 'Investments', value: Math.max(0, x.invested), color: t.slots[5] }, { key: 'Left over', value: Math.max(0, x.left), color: t.slots[6] }].filter((p) => p.value > 0);
  return (
    <Page footer={footer} top={
      <TopBar title="Reports">
        <Segmented value={span} onChange={setSpan} options={[{ value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
        {year ? <Stepper label={String(ym.year)} onPrev={() => setYM({ ...ym, year: ym.year - 1 })} onNext={() => setYM(ym.year + 1 === now.year && ym.month > now.month ? now : { ...ym, year: ym.year + 1 })} atEnd={ym.year >= now.year} />
          : <Stepper label={monthLabel(ym)} onPrev={() => setYM(shiftYM(ym, -1))} onNext={() => setYM(shiftYM(ym, 1))} atEnd={ymKey(ym) >= ymKey(now)} />}
      </TopBar>}>
      {r.empty ? <Empty title={`Nothing recorded in ${r.title}`} body="Pick another period, or start recording and this fills in." /> : (
        <>
          <View style={{ gap: space.m }}>
            <View>
              <Txt tone="muted">{x.left < 0 ? 'More went out than came in, by' : 'Left over'}</Txt>
              <Money n={Math.abs(x.left)} v="display" fit />
              <Txt v="small" tone="muted">{`${asOfLabel(r)}${r.keptPct !== null && r.keptPct > 0 ? `. ${pct(r.keptPct, 0)} of income went to savings, investments and debt.` : ''}`}</Txt>
            </View>
            {out.length > 1 ? <><Band parts={out} track={t.track} label={out.map((p) => `${p.key} ${m(p.value)}`).join(', ')} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l, rowGap: 4 }}>{out.map((p) => <View key={p.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={p.color} /><Txt v="small">{p.key}</Txt></View>)}</View></> : null}
          </View>
          <List>
            <Row title="Income" right={m(x.income)} />
            {x.dividends ? <Row title="Dividends" right={m(x.dividends)} /> : null}
            <Row title="Spending" right={m(-x.spending)} />
            {x.debtPaid ? <Row title="Debt repayments" right={m(-x.debtPaid)} /> : null}
            {x.saved ? <Row title="Savings goals" right={m(-x.saved)} /> : null}
            {x.invested ? <Row title="Investments" detail="Buys and deposits, less sales" right={m(-x.invested)} /> : null}
          </List>
          {year ? <Section title="Month by month"><MonthBars key={ym.year} data={r.months.map((a) => ({ label: MONTHS[a.month - 1], income: a.income + a.dividends, out: a.spending + a.debtPaid + Math.max(0, a.saved) + Math.max(0, a.invested) }))} /></Section> : null}
          {r.categories.some((c) => c.spent) ? <Section title="Where it was spent"><List>{r.categories.filter((c) => c.spent).map((c) => <Row key={c.name} title={c.name} right={m(c.spent)} rightDetail={pct(c.share)}><Progress value={c.spent} of={r.categories[0].spent} color={t.slots[0]} /></Row>)}</List></Section> : null}
          {r.planned ? <Section title="Plan against actual"><List>{r.buckets.map((b) => <Row key={b.id} title={b.name} left={<Dot color={t.slots[b.slot % 8]} />} right={m(b.actual)} rightDetail={`of ${m(b.planned)}`} />)}</List></Section> : null}
          <Section title={`Net worth on ${dateLabel(r.asOf)}`}>
            <List>
              <Row title="Cash" right={n.cash === null ? 'Not entered' : m(n.cash)} />
              <Row title="Investments" right={m(n.investments)} />
              {n.savings ? <Row title="Savings goals" right={m(n.savings)} /> : null}
              {n.owedToMe ? <Row title="Owed to you" right={m(n.owedToMe)} /> : null}
              <Row title="You owe" right={m(-n.iOwe)} />
              <Row title="Net worth" right={m(n.total)} />
            </List>
          </Section>
        </>
      )}
    </Page>
  );
}
