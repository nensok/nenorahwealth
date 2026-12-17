import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Button, Page, Section, TopBar, Txt } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { readOriginal } from '@/lib/db/client';
import { loadSnapshot } from '@/lib/db/repo';
import { backUpAndRecord, openBackup, pickBackup, replaceWith } from '@/lib/export/backup';
import { canSaveToFolder, deliver, type Where } from '@/lib/export/files';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
export default function Backup() {
  const [busy, setBusy] = useState<Where | 'restore' | null>(null);
  const [original, setOriginal] = useState<Uint8Array | null>(null);
  useEffect(() => { readOriginal().then(setOriginal).catch(() => {}); }, []);
  async function saveOriginal() {
    try { await deliver('NoraWealth version 1 records.db', 'application/octet-stream', original!, canSaveToFolder ? 'save' : 'share'); } catch (e) { tell('Could not save the copy', why(e)); }
  }
  async function save(where: Where) {
    setBusy(where);
    try { if ((await backUpAndRecord(where)) && where === 'save') tell('Backup saved', 'Keep a copy off this phone too, such as in Google Drive or on your computer.'); } catch (e) { tell('Could not back up', why(e)); }
    setBusy(null);
  }
  async function restore() {
    setBusy('restore');
    try {
      const f = await pickBackup();
      if (f) {
        const b = await openBackup(f.bytes), s = await loadSnapshot(b.db);
        if (await ask('Replace everything with this backup?', `${f.name} holds ${s.income.length} income, ${s.expenses.length} expenses, ${s.holdings.length} investments and ${s.debts.length} debts. What is in the app now will be replaced, and this cannot be undone.`, 'Replace', true)) {
          await replaceWith(b);
          tell('Restored', 'Your records are back.');
          if (router.canGoBack()) router.back();
        } else await b.discard();
      }
    } catch (e) { tell('Could not restore', why(e)); }
    setBusy(null);
  }
  return (
    <Page top={<TopBar title="Back up and restore" />}>
      <Section title="Back up">
        <Txt>One file with everything in it. It is not locked by your PIN, so keep it somewhere private.</Txt>
        {canSaveToFolder ? <Button label="Save to phone" onPress={() => save('save')} busy={busy === 'save'} disabled={!!busy} /> : null}
        <Button label={canSaveToFolder ? 'Share' : 'Download'} kind={canSaveToFolder ? 'quiet' : 'primary'} onPress={() => save('share')} busy={busy === 'share'} disabled={!!busy} />
      </Section>
      <Section title="Restore">
        <Txt>Choose a backup file. It is checked first, and you see what is in it before anything is replaced. Backups from version 1 work too.</Txt>
        <Button label="Choose a backup file" kind="quiet" onPress={restore} busy={busy === 'restore'} disabled={!!busy} />
      </Section>
      {original ? (
        <Section title="Your version 1 records">
          <Txt>A copy from just before the upgrade to 2.0, exactly as it was.</Txt>
          <Button label="Save that copy" kind="quiet" onPress={saveOriginal} disabled={!!busy} />
        </Section>
      ) : null}
    </Page>
  );
}
