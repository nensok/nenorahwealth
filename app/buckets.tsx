import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dot, Field, List, Notice, Page, Row, Section, TopBar, Txt, useTheme } from '@/components/ui';
import { ask } from '@/lib/app/dialog';
import { deleteBucket, insert, update } from '@/lib/db/repo';
import type { Bucket } from '@/lib/db/types';
import { useApp, useSnap } from '@/stores/app';

const WHAT: Record<Bucket['kind'], string> = { spend: '', debt: 'Counts repayments you record', save: 'Counts money put into savings goals', invest: 'Counts buys and deposits, less sales and withdrawals' };
const MAX = 8;

export default function Buckets() {
  const t = useTheme(), s = useSnap(), write = useApp((x) => x.write);
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const [name, setName] = useState('');
  const open = (b: Bucket | 'new') => { setEdit(b === 'new' ? 'new' : b.id); setName(b === 'new' ? '' : b.name); };
  async function save() {
    if (!name.trim()) return;
    const slot = Array.from({ length: MAX }, (_, i) => i).find((i) => !s.buckets.some((b) => b.slot === i)) ?? 6;
    await write<unknown>((db) => edit === 'new' ? insert(db, 'buckets', { name: name.trim(), kind: 'spend', slot, sort: s.buckets.length }) : update(db, 'buckets', edit as number, { name: name.trim() }));
    setEdit(null);
  }
  async function del(b: Bucket) {
    if (await ask(`Delete ${b.name}?`, 'Its share is removed from every plan and its categories move to Needs. Your expenses stay.', 'Delete', true)) { await write((db) => deleteBucket(db, b.id)); setEdit(null); }
  }
  const form = <View style={{ padding: 16, gap: 12 }}><Field label={edit === 'new' ? 'New bucket' : 'Name'} value={name} onChangeText={setName} autoFocus placeholder="For example, School fees" /><View style={{ flexDirection: 'row', gap: 12 }}><Button label="Save" onPress={save} disabled={!name.trim()} style={{ flex: 1 }} /><Button label="Cancel" kind="quiet" onPress={() => setEdit(null)} style={{ flex: 1 }} /></View></View>;
  return (
    <Page keyboard top={<TopBar title="Buckets" />}>
      <Txt tone="muted">Buckets are the shares your salary is split into. Choose which categories count towards each one on the Categories screen.</Txt>
      <Section>
        <List>
          {s.buckets.map((b) => edit === b.id ? <View key={b.id}>{form}{b.kind === 'spend' && b.id !== 1 ? <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}><Button label="Delete bucket" kind="danger" onPress={() => del(b)} /></View> : null}</View>
            : <Row key={b.id} title={b.name} left={<Dot color={t.slots[b.slot % 8]} />} detail={b.kind === 'spend' ? s.categories.filter((c) => c.bucketId === b.id).map((c) => c.name).join(', ') || 'No categories yet' : WHAT[b.kind]} onPress={() => open(b)} chevron />)}
          {edit === 'new' ? form : null}
        </List>
        {edit === null && s.buckets.length < MAX ? <Button label="Add a bucket" kind="quiet" icon="add" onPress={() => open('new')} /> : null}
        {s.buckets.length >= MAX ? <Notice>Eight buckets is the most a plan can show clearly.</Notice> : null}
      </Section>
    </Page>
  );
}
