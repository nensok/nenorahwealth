import { DEFAULT_CATEGORIES } from "@/constants/categories";
import type { SQLiteDatabase } from "expo-sqlite";
import {
  CURRENT_SCHEMA_VERSION,
  SQL_BUDGETS,
  SQL_CATEGORIES,
  SQL_EXPENSES,
  SQL_INCOME,
  SQL_INDEXES,
  SQL_INVESTMENTS,
  SQL_INVESTMENT_TRANSACTIONS,
  SQL_RECURRING,
  SQL_SCHEMA_VERSION,
  SQL_SETTINGS,
} from "./schema";

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  try {
    // Ensure schema_version table exists
    await db.execAsync(SQL_SCHEMA_VERSION);

    // Safely get current version
    const versionRow = await db
      .getFirstAsync<{
        version: number;
      }>("SELECT version FROM schema_version LIMIT 1")
      .catch(() => null);

    const currentVersion = versionRow?.version ?? 0;

    if (currentVersion >= CURRENT_SCHEMA_VERSION) return;

    // Wrap EVERYTHING in a transaction (critical)
    await db.withTransactionAsync(async () => {
      // ── v0 → v1: initial schema ─────────────────────────────
      if (currentVersion < 1) {
        // Only include indexes for tables created in this step.
        // Indexes for budgets and investment_transactions are created
        // in their own migration steps (v4 and v6 respectively).
        const v1Indexes = SQL_INDEXES.filter(
          (sql) => !sql.includes('budgets') && !sql.includes('investment_transactions'),
        );
        const statements = [
          SQL_SETTINGS,
          SQL_CATEGORIES,
          SQL_INCOME,
          SQL_EXPENSES,
          SQL_INVESTMENTS,
          ...v1Indexes,
        ];

        for (const sql of statements) {
          await db.execAsync(sql);
        }

        // Seed settings
        await db.runAsync(
          `INSERT OR IGNORE INTO settings 
           (id, user_name, currency_symbol, onboarding_done) 
           VALUES (1, '', '₦', 0)`,
        );

        // Seed default categories
        for (const cat of DEFAULT_CATEGORIES) {
          await db.runAsync(
            `INSERT INTO categories (name, color, icon, is_default) 
             VALUES (?, ?, ?, 1)`,
            [cat.name, cat.color, cat.icon],
          );
        }
      }

      // ── v1 → v2: ensure investments table exists ────────────
      if (currentVersion < 2) {
        await db.execAsync(SQL_INVESTMENTS);
      }

      // ── v2 → v3: add theme column ───────────────────────────
      if (currentVersion < 3) {
        try {
          await db.execAsync(
            `ALTER TABLE settings 
             ADD COLUMN theme TEXT NOT NULL DEFAULT 'dark'`,
          );
        } catch {
          // Ignore if column already exists
        }
      }

      // ── v3 → v4: budgets ────────────────────────────────────
      if (currentVersion < 4) {
        await db.execAsync(SQL_BUDGETS);
        await db.execAsync(
          `CREATE INDEX IF NOT EXISTS idx_budgets_year_month 
           ON budgets(year, month)`,
        );
      }

      // ── v4 → v5: recurring ──────────────────────────────────
      if (currentVersion < 5) {
        await db.execAsync(SQL_RECURRING);
      }

      // ── v5 → v6: investment transactions ────────────────────
      if (currentVersion < 6) {
        await db.execAsync(SQL_INVESTMENT_TRANSACTIONS);
        await db.execAsync(
          `CREATE INDEX IF NOT EXISTS idx_inv_tx_investment 
           ON investment_transactions(investment_id)`,
        );
      }

      // ── v6 → v7: rename category ────────────────────────────
      if (currentVersion < 7) {
        await db.runAsync(
          `UPDATE categories 
           SET name = 'Gift' 
           WHERE name = 'Giving' AND is_default = 1`,
        );
      }

      // Update schema version (clean + safe)
      await db.execAsync(`DELETE FROM schema_version`);
      await db.runAsync(`INSERT INTO schema_version (version) VALUES (?)`, [
        CURRENT_SCHEMA_VERSION,
      ]);
    });

    console.log("Migrations completed successfully");
  } catch (error) {
    console.error("Migration failed:", error);
  }
}
