import { File, Paths } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { checkingCopy, OLDER_DB_NAME } from './client';
import { runMigrations } from './migrations';
import { mergeOlder, saveSettings, type OlderRecords } from './repo';
import type { Db } from './types';

/** Runs `task` on an upgraded copy, so the old file itself is never changed. */
async function withOlder<R>(task: (old: Db) => Promise<R>): Promise<R | null> {
  if (Platform.OS === 'web') return null;
  if (!new File(Paths.document, 'SQLite', OLDER_DB_NAME).exists) return null;
  const file = await SQLite.openDatabaseAsync(OLDER_DB_NAME, { useNewConnection: true });
  try {
    if (!(await file.getFirstAsync("SELECT 1 FROM sqlite_master WHERE name = 'schema_version'"))) return null;
    const copy = await checkingCopy(file);
    try {
      await runMigrations(copy.db);
      return await task(copy.db);
    } finally {
      await copy.discard();
    }
  } finally {
    await file.closeAsync();
  }
}

/** Records in the older file that are not in this one, or null. A damaged old file must never stop the app opening. */
export async function findOlder(db: Db): Promise<OlderRecords | null> {
  try {
    const n = await withOlder((old) => mergeOlder(db, old, true));
    return n?.total ? n : null;
  } catch {
    return null;
  }
}
export async function bringInOlder(db: Db): Promise<OlderRecords | null> {
  const n = await withOlder((old) => mergeOlder(db, old, false));
  if (n) await saveSettings(db, { olderRecordsDone: true });
  return n;
}
