import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { checkingCopy, getSqlite } from '../db/client';
import { runMigrations } from '../db/migrations';
import type { Db } from '../db/types';
import { today } from '../core/dates';
import { ask } from '../app/dialog';
import { useApp } from '@/stores/app';
import { canSaveToFolder, deliver, type Where } from './files';

const MIME = 'application/octet-stream';

/** A consistent copy of the live database, including anything not yet flushed to the main file. */
export async function backUp(where: Where): Promise<boolean> {
  const db = await getSqlite();
  return deliver(`NoraWealth backup ${today()}.db`, MIME, await db.serializeAsync(), where);
}
const recordBackup = () => useApp.getState().setSettings({ lastBackup: today(), backupSnooze: null });
/** Backs up and notes the date. The share sheet does not say whether anything was sent, so after sharing we ask. */
export async function backUpAndRecord(where: Where): Promise<boolean> {
  if (!(await backUp(where))) return false;
  const saved = (where === 'save' && canSaveToFolder) || (await ask('Did you save the backup?', 'Only say yes if the file reached somewhere safe, such as Google Drive or your computer.', 'Yes, saved'));
  if (saved) await recordBackup();
  return true;
}
/** For the error screen: works even when the upgrade has failed. */
export const saveRawCopy = () => backUp(Platform.OS === 'android' ? 'save' : 'share');

export interface CheckedBackup { sqlite: SQLite.SQLiteDatabase; db: Db; discard: () => Promise<void> }

/** Checks a chosen file and upgrades a copy of it. Throws a plain explanation if it cannot be used. */
export async function openBackup(bytes: Uint8Array): Promise<CheckedBackup> {
  const notOurs = new Error('That file is not a NoraWealth backup. Your records have not been changed.');
  if (new TextDecoder().decode(bytes.slice(0, 15)) !== 'SQLite format 3') throw notOurs;
  // Bytes 18 and 19 mark write-ahead logging, which an in-memory copy cannot use. 1.x backups have it on.
  const plain = bytes.slice();
  plain[18] = 1; plain[19] = 1;
  const file = await SQLite.deserializeDatabaseAsync(plain, { useNewConnection: true });
  let copy: CheckedBackup;
  try {
    const n = await file.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('schema_version','settings','income','expenses','categories')");
    if (n?.n !== 5) throw notOurs;
    const ok = await file.getFirstAsync<Record<string, string>>('PRAGMA integrity_check');
    if (!ok || Object.values(ok)[0] !== 'ok') throw new Error('That backup is damaged. Your records have not been changed.');
    copy = await checkingCopy(file);
  } finally {
    await file.closeAsync();
  }
  try {
    await runMigrations(copy.db);
    return copy;
  } catch (e) {
    await copy.discard();
    throw e;
  }
}
export async function pickBackup(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled) return null;
  const a = r.assets[0];
  const bytes = Platform.OS === 'web' ? new Uint8Array(await (await fetch(a.uri)).arrayBuffer()) : await new File(a.uri).bytes();
  return { name: a.name, bytes };
}
/** Replaces every record with the checked copy. SQLite's own backup call does it in one step, so it cannot be left half done. */
export async function replaceWith(checked: CheckedBackup): Promise<void> {
  await SQLite.backupDatabaseAsync({ sourceDatabase: checked.sqlite, destDatabase: await getSqlite() });
  await checked.discard();
  await useApp.getState().init();
  // The records now match a file the user holds.
  await recordBackup();
}
export async function restoreFromFile(): Promise<boolean> {
  const f = await pickBackup();
  if (!f) return false;
  await replaceWith(await openBackup(f.bytes));
  return true;
}
