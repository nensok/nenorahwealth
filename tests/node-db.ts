import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../lib/db/types';

export function openNodeDb(path = ':memory:'): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(path);
  const p = (v: unknown[] = []) => v as never[];
  return {
    raw,
    execAsync: async (sql) => { raw.exec(sql); },
    runAsync: async (sql, params) => { const r = raw.prepare(sql).run(...p(params)); return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) }; },
    getAllAsync: async <T>(sql: string, params?: unknown[]) => raw.prepare(sql).all(...p(params)) as T[],
    getFirstAsync: async <T>(sql: string, params?: unknown[]) => (raw.prepare(sql).get(...p(params)) as T) ?? null,
    withTransactionAsync: async (task) => { raw.exec('BEGIN'); try { await task(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; } },
  };
}
