import * as SQLite from 'expo-sqlite';
import type { Db } from './types';

export const DB_NAME = 'nenorahwealth.db';
/** Used by the app until 4 April 2026. Opened only to look for records left behind. */
export const OLDER_DB_NAME = 'nonorahwealth.db';

// One shared promise, so two callers at launch never open the file twice.
/** expo-sqlite's overloads, narrowed to the one shape the data layer uses. */
export const asDb = (db: SQLite.SQLiteDatabase): Db => ({
  execAsync: (sql) => db.execAsync(sql),
  runAsync: (sql, params = []) => db.runAsync(sql, params),
  getAllAsync: (sql, params = []) => db.getAllAsync(sql, params),
  getFirstAsync: (sql, params = []) => db.getFirstAsync(sql, params),
  withTransactionAsync: (task) => db.withTransactionAsync(task),
});

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

export function getSqlite(): Promise<SQLite.SQLiteDatabase> {
  opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync('PRAGMA busy_timeout = 5000;');
    // WAL is faster but optional: a hot reload can briefly hold the lock.
    await db.execAsync('PRAGMA journal_mode = WAL;').catch(() => {});
    return db;
  })();
  opening.catch(() => { opening = null; });
  return opening;
}
export const getDb = async (): Promise<Db> => asDb(await getSqlite());

const CHECK_DB = 'checking-copy.db';
/**
 * Copies `source` into a throwaway database file, where it can be checked and upgraded without touching the original.
 * A real file, not ':memory:': upgrading a deserialized in-memory database stalls in the browser build.
 */
export async function checkingCopy(source: SQLite.SQLiteDatabase): Promise<{ sqlite: SQLite.SQLiteDatabase; db: Db; discard: () => Promise<void> }> {
  await SQLite.deleteDatabaseAsync(CHECK_DB).catch(() => {}); // left over from an interrupted check
  const sqlite = await SQLite.openDatabaseAsync(CHECK_DB, { useNewConnection: true });
  const discard = async () => {
    await sqlite.closeAsync().catch(() => {});
    await SQLite.deleteDatabaseAsync(CHECK_DB).catch(() => {});
  };
  try {
    await SQLite.backupDatabaseAsync({ sourceDatabase: source, destDatabase: sqlite });
    return { sqlite, db: asDb(sqlite), discard };
  } catch (e) {
    await discard();
    throw e;
  }
}

const BEFORE_V2 = 'before-version-2.db';
/** Keeps the 1.x records exactly as they were, once, before the first upgrade to 2.0. */
export async function keepOriginal(): Promise<void> {
  const live = await getSqlite();
  if (!(await live.getFirstAsync("SELECT 1 FROM sqlite_master WHERE name = 'schema_version'"))) return; // new install
  const v = await live.getFirstAsync<{ version: number }>('SELECT version FROM schema_version');
  if (!v || v.version >= 8) return;
  const copy = await SQLite.openDatabaseAsync(BEFORE_V2, { useNewConnection: true });
  try { await SQLite.backupDatabaseAsync({ sourceDatabase: live, destDatabase: copy }); } finally { await copy.closeAsync(); }
}
/** The kept 1.x records as a file, or null when this phone never had 1.x. */
export async function readOriginal(): Promise<Uint8Array | null> {
  const db = await SQLite.openDatabaseAsync(BEFORE_V2, { useNewConnection: true });
  try { return (await db.getFirstAsync("SELECT 1 FROM sqlite_master WHERE name = 'schema_version'")) ? await db.serializeAsync() : null; } finally { await db.closeAsync(); }
}
