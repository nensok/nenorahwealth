import type { Frequency, ISODate } from '../core/dates';
import type { ShareMode } from '../core/allocation';
import type { InterestKind } from '../core/debts';
import type { AssetType, TradeType } from '../core/holdings';

type Bind = string | number | null;
/** The slice of expo-sqlite we use. Tests supply the same shape over Node's SQLite. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: Bind[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync<T>(sql: string, params?: Bind[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: Bind[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface Settings { userName: string; currencySymbol: string; onboardingDone: boolean; theme: 'dark' | 'light'; reminders: boolean; olderRecordsDone: boolean; phoneUnlock: boolean; setupDone: boolean; lastBackup: ISODate | null; backupSnooze: ISODate | null }
export interface Category { id: number; name: string; color: string; icon: string | null; isDefault: boolean; bucketId: number }
export interface Income { id: number; amount: number; source: string; month: number; year: number; date: ISODate; notes: string | null; createdAt: string }
export interface Expense { id: number; amount: number; categoryId: number; description: string; date: ISODate; month: number; year: number; createdAt: string }
export type BucketKind = 'spend' | 'debt' | 'save' | 'invest';
export interface Bucket { id: number; name: string; kind: BucketKind; slot: number; sort: number }
export interface Plan { id: number; month: number; year: number; salary: number }
export interface PlanShare { id: number; planId: number; bucketId: number; mode: ShareMode; value: number }
export interface Limit { id: number; categoryId: number; amount: number; month: number; year: number }
export interface Holding { id: number; stockName: string; ticker: string | null; assetType: AssetType; notes: string | null }
export interface TradeRow { id: number; investmentId: number; type: TradeType; quantity: number; price: number; fees: number; date: ISODate; notes: string | null; legacy: boolean; createdAt: string }
export interface PriceRow { id: number; investmentId: number; date: ISODate; value: number }
export interface Goal { id: number; name: string; target: number; targetDate: ISODate | null; notes: string | null }
export interface GoalEntry { id: number; goalId: number; amount: number; date: ISODate; notes: string | null; createdAt: string }
export interface Debt {
  id: number; direction: 'owe' | 'owed'; name: string; principal: number; interest: InterestKind; rate: number; startDate: ISODate;
  dueDate: ISODate | null; payment: number; payDay: number | null; cashMoved: boolean; notes: string | null; createdAt: string;
}
export interface DebtPayment { id: number; debtId: number; amount: number; date: ISODate; notes: string | null; createdAt: string }
export interface Checkpoint { id: number; date: ISODate; amount: number; createdAt: string }
export interface Recurring {
  id: number; type: 'income' | 'expense'; amount: number; title: string; categoryId: number | null; frequency: Frequency;
  nextDueDate: ISODate; anchorDay: number; active: boolean;
}

/** Everything the app knows. Small enough for one person's records to hold in memory, so every screen derives from the same facts. */
export interface Snapshot {
  categories: Category[]; income: Income[]; expenses: Expense[]; buckets: Bucket[]; plans: Plan[]; planShares: PlanShare[]; limits: Limit[];
  holdings: Holding[]; trades: TradeRow[]; prices: PriceRow[]; goals: Goal[]; goalEntries: GoalEntry[]; debts: Debt[];
  debtPayments: DebtPayment[]; checkpoints: Checkpoint[]; recurring: Recurring[];
}
