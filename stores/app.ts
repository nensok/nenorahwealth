import { create } from 'zustand';
import { currentYM, type YM } from '@/lib/core/dates';
import { findOlder } from '@/lib/db/older';
import { getDb, keepOriginal } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrations';
import { getSettings, loadSnapshot, recordDue, saveSettings, type OlderRecords } from '@/lib/db/repo';
import type { Db, Settings, Snapshot } from '@/lib/db/types';
import { pinExists } from '@/lib/app/pin';
import { syncReminders } from '@/lib/app/reminders';

interface AppState {
  status: 'loading' | 'ready' | 'failed';
  error: string;
  settings: Settings;
  snap: Snapshot;
  pinSet: boolean;
  unlocked: boolean;
  /** Regular items recorded on this launch, shown once on Home. */
  recorded: number;
  older: OlderRecords | null;
  /** The month being looked at, shared by Plan and Money. */
  ym: YM;

  init: () => Promise<void>;
  /** Run a write, then reload. Every change to the data goes through here. */
  write: <R>(task: (db: Db) => Promise<R>) => Promise<R>;
  setSettings: (s: Partial<Settings>) => Promise<void>;
  set: (s: Partial<Pick<AppState, 'ym' | 'unlocked' | 'pinSet' | 'recorded' | 'older'>>) => void;
}

const empty: Snapshot = { categories: [], income: [], expenses: [], buckets: [], plans: [], planShares: [], limits: [], holdings: [], trades: [], prices: [], goals: [], goalEntries: [], debts: [], debtPayments: [], checkpoints: [], recurring: [] };

export const useApp = create<AppState>((set, get) => ({
  status: 'loading', error: '', snap: empty, pinSet: false, unlocked: false, recorded: 0, older: null, ym: currentYM(),
  settings: { userName: '', currencySymbol: '₦', onboardingDone: false, theme: 'light', reminders: false, olderRecordsDone: false, phoneUnlock: false, setupDone: false, lastBackup: null, backupSnooze: null },

  init: async () => {
    try {
      const db = await getDb();
      await keepOriginal();
      await runMigrations(db);
      const recorded = await recordDue(db);
      const settings = await getSettings(db);
      set({ settings, snap: await loadSnapshot(db), pinSet: await pinExists(), recorded, status: 'ready' });
      syncReminders(get().snap, settings);
      if (!settings.olderRecordsDone) set({ older: await findOlder(db) });
    } catch (e) {
      set({ status: 'failed', error: e instanceof Error ? e.message : String(e) });
    }
  },
  write: async (task) => {
    const db = await getDb();
    try {
      return await task(db);
    } finally {
      const [snap, settings] = [await loadSnapshot(db), await getSettings(db)];
      set({ snap, settings });
      syncReminders(snap, settings);
    }
  },
  setSettings: async (s) => { await get().write((db) => saveSettings(db, s)); },
  set: (s) => set(s),
}));

export const useSnap = () => useApp((s) => s.snap);
export const useCurrency = () => useApp((s) => s.settings.currencySymbol);
