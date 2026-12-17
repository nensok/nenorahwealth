import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, Dot, Field, List, Page, Row, TopBar, Txt, useTheme, Wrap } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { deleteCategory, insert, update } from '@/lib/db/repo';
import type { Category } from '@/lib/db/types';
import { useApp, useSnap } from '@/stores/app';

export default function Categories() {
  const t = useTheme(), s = useSnap(), write = useApp((x) => x.write);
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const [name, setName] = useState('');
  const [bucketId, setBucket] = useState(1);
  const spend = s.buckets.filter((b) => b.kind === 'spend');
  const bucket = (id: number) => s.buckets.find((b) => b.id === id);
  const open = (c: Category | 'new') => { setEdit(c === 'new' ? 'new' : c.id); setName(c === 'new' ? '' : c.name); setBucket(c === 'new' ? 1 : c.bucketId); };
  async function save() {
    const n = name.trim();
    if (s.categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.id !== edit)) return tell('That name is taken', `You already have a category called ${n}.`);
    await write<unknown>((db) => edit === 'new' ? insert(db, 'categories', { name: n, bucketId, color: t.slots[bucket(bucketId)!.slot % 8] }) : update(db, 'categories', edit as number, { name: n, bucketId }));
    setEdit(null);
  }
  async function del(c: Category) {
    if (!(await ask(`Delete ${c.name}?`, 'This only works if nothing uses it.', 'Delete', true))) return;
    const why = await write((db) => deleteCategory(db, c.id));
    if (why) tell('Still in use', why); else setEdit(null);
  }
  const form = (
    <View style={{ padding: 16, gap: 16 }}>
      <Field label={edit === 'new' ? 'New category' : 'Name'} value={name} onChangeText={setName} autoFocus placeholder="For example, Health" />
      <View style={{ gap: 8 }}><Txt v="strong">Counts towards</Txt><Wrap>{spend.map((b) => <Choice key={b.id} label={b.name} color={t.slots[b.slot % 8]} on={bucketId === b.id} onPress={() => setBucket(b.id)} />)}</Wrap></View>
      <View style={{ flexDirection: 'row', gap: 12 }}><Button label="Save" onPress={save} disabled={!name.trim()} style={{ flex: 1 }} /><Button label="Cancel" kind="quiet" onPress={() => setEdit(null)} style={{ flex: 1 }} /></View>
    </View>
  );
  return (
    <Page keyboard top={<TopBar title="Categories" />}>
      <List>
        {s.categories.map((c) => edit === c.id ? <View key={c.id}>{form}{s.categories.length > 1 ? <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}><Button label="Delete category" kind="danger" onPress={() => del(c)} /></View> : null}</View>
          : <Row key={c.id} title={c.name} detail={bucket(c.bucketId)?.name} left={<Dot color={t.slots[(bucket(c.bucketId)?.slot ?? 0) % 8]} />} onPress={() => open(c)} chevron />)}
        {edit === 'new' ? form : null}
      </List>
      {edit === null ? <Button label="Add a category" kind="quiet" icon="add" onPress={() => open('new')} /> : null}
    </Page>
  );
}
