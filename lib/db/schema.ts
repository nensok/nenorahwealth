// v1 to v7 tables below are frozen: they describe what 1.x phones already have.
// New columns and tables belong in a migration step, never in an edit here.
// ─────────────────────────────────────────────────────────────
// Schema Version Table (safe single-row design)
// ─────────────────────────────────────────────────────────────
export const SQL_SCHEMA_VERSION = `
  CREATE TABLE IF NOT EXISTS schema_version (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    version INTEGER NOT NULL
  );
`;

// ─────────────────────────────────────────────────────────────
// Settings
// ─────────────────────────────────────────────────────────────
export const SQL_SETTINGS = `
  CREATE TABLE IF NOT EXISTS settings (
    id              INTEGER PRIMARY KEY NOT NULL,
    user_name       TEXT    NOT NULL DEFAULT '',
    currency_symbol TEXT    NOT NULL DEFAULT '₦',
    onboarding_done INTEGER NOT NULL DEFAULT 0,
    theme           TEXT    NOT NULL DEFAULT 'dark',
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`;

// ─────────────────────────────────────────────────────────────
// Categories
// ─────────────────────────────────────────────────────────────
export const SQL_CATEGORIES = `
  CREATE TABLE IF NOT EXISTS categories (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    color      TEXT    NOT NULL DEFAULT '#0a7ea4',
    icon       TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`;

// ─────────────────────────────────────────────────────────────
// Income
// ─────────────────────────────────────────────────────────────
export const SQL_INCOME = `
  CREATE TABLE IF NOT EXISTS income (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    amount     REAL    NOT NULL,
    source     TEXT    NOT NULL,
    month      INTEGER NOT NULL,
    year       INTEGER NOT NULL,
    notes      TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`;

// ─────────────────────────────────────────────────────────────
// Expenses
// ─────────────────────────────────────────────────────────────
export const SQL_EXPENSES = `
  CREATE TABLE IF NOT EXISTS expenses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    amount      REAL    NOT NULL,
    category_id INTEGER NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    date        TEXT    NOT NULL,
    month       INTEGER NOT NULL,
    year        INTEGER NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );
`;

// ─────────────────────────────────────────────────────────────
// Investments
// ─────────────────────────────────────────────────────────────
export const SQL_INVESTMENTS = `
  CREATE TABLE IF NOT EXISTS investments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    stock_name    TEXT NOT NULL,
    ticker        TEXT,
    quantity      REAL NOT NULL,
    buy_price     REAL NOT NULL,
    current_price REAL NOT NULL,
    notes         TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

// ─────────────────────────────────────────────────────────────
// Budgets
// ─────────────────────────────────────────────────────────────
export const SQL_BUDGETS = `
  CREATE TABLE IF NOT EXISTS budgets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    amount      REAL    NOT NULL,
    month       INTEGER NOT NULL,
    year        INTEGER NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(category_id, month, year),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );
`;

// ─────────────────────────────────────────────────────────────
// Recurring Transactions
// ─────────────────────────────────────────────────────────────
export const SQL_RECURRING = `
  CREATE TABLE IF NOT EXISTS recurring_transactions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    type          TEXT    NOT NULL,
    amount        REAL    NOT NULL,
    title         TEXT    NOT NULL,
    category_id   INTEGER,
    frequency     TEXT    NOT NULL,
    next_due_date TEXT    NOT NULL,
    active        INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );
`;

// ─────────────────────────────────────────────────────────────
// Investment Transactions
// ─────────────────────────────────────────────────────────────
export const SQL_INVESTMENT_TRANSACTIONS = `
  CREATE TABLE IF NOT EXISTS investment_transactions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    investment_id INTEGER NOT NULL,
    type          TEXT    NOT NULL,
    quantity      REAL    NOT NULL,
    price         REAL    NOT NULL,
    date          TEXT    NOT NULL,
    notes         TEXT,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (investment_id) REFERENCES investments(id)
  );
`;

// ─────────────────────────────────────────────────────────────
// Indexes (ONE statement per entry)
// ─────────────────────────────────────────────────────────────
export const SQL_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_income_year_month 
   ON income(year, month);`,

  `CREATE INDEX IF NOT EXISTS idx_expenses_year_month 
   ON expenses(year, month);`,

  `CREATE INDEX IF NOT EXISTS idx_expenses_category 
   ON expenses(category_id);`,

  `CREATE INDEX IF NOT EXISTS idx_budgets_year_month 
   ON budgets(year, month);`,

  `CREATE INDEX IF NOT EXISTS idx_inv_tx_investment 
   ON investment_transactions(investment_id);`,
];

// ─────────────────────────────────────────────────────────────
// Schema Version
// ─────────────────────────────────────────────────────────────
export const CURRENT_SCHEMA_VERSION = 10;

// ─────────────────────────────────────────────────────────────
// v8 (NoraWealth 2.0)
// ─────────────────────────────────────────────────────────────
export const SQL_V8 = [
  // Income gains a real date. Keep the recorded day when it fell in the same month, else use the 1st.
  `ALTER TABLE income ADD COLUMN date TEXT`,
  `UPDATE income SET date = CASE
     WHEN strftime('%Y-%m', created_at, 'localtime') = printf('%04d-%02d', year, month) THEN date(created_at, 'localtime')
     ELSE printf('%04d-%02d-01', year, month) END`,

  // kind: spend | debt | save | invest. It decides where the "actual" figure comes from.
  `CREATE TABLE buckets (
     id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'spend',
     slot INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0)`,
  `INSERT INTO buckets (id, name, kind, slot, sort) VALUES
     (1,'Needs','spend',0,0),(2,'Giving','spend',1,1),(3,'Family','spend',2,2),
     (4,'Debt','debt',3,3),(5,'Savings','save',4,4),(6,'Investments','invest',5,5)`,
  `ALTER TABLE categories ADD COLUMN bucket_id INTEGER NOT NULL DEFAULT 1`,
  `UPDATE categories SET bucket_id = CASE
     WHEN lower(name) IN ('gift','giving','tithe','offering','church','charity') THEN 2
     WHEN lower(name) = 'family' THEN 3 ELSE 1 END`,

  `CREATE TABLE plans (id INTEGER PRIMARY KEY AUTOINCREMENT, month INTEGER NOT NULL, year INTEGER NOT NULL,
     salary REAL NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(month, year))`,
  `CREATE TABLE plan_shares (id INTEGER PRIMARY KEY AUTOINCREMENT, plan_id INTEGER NOT NULL, bucket_id INTEGER NOT NULL,
     mode TEXT NOT NULL, value REAL NOT NULL, UNIQUE(plan_id, bucket_id))`,

  // 1.x trades never changed the holding, so the holding itself becomes an opening entry and old trades are history only.
  `ALTER TABLE investments ADD COLUMN asset_type TEXT NOT NULL DEFAULT 'stock'`,
  `ALTER TABLE investment_transactions ADD COLUMN fees REAL NOT NULL DEFAULT 0`,
  `ALTER TABLE investment_transactions ADD COLUMN legacy INTEGER NOT NULL DEFAULT 0`,
  `UPDATE investment_transactions SET legacy = 1`,
  `INSERT INTO investment_transactions (investment_id, type, quantity, price, date, notes)
     SELECT id, 'opening', quantity, buy_price, date(created_at, 'localtime'), 'Holding carried over from version 1' FROM investments WHERE quantity > 0`,
  `CREATE TABLE price_points (id INTEGER PRIMARY KEY AUTOINCREMENT, investment_id INTEGER NOT NULL, date TEXT NOT NULL,
     value REAL NOT NULL, UNIQUE(investment_id, date))`,
  `INSERT INTO price_points (investment_id, date, value) SELECT id, date(updated_at, 'localtime'), current_price FROM investments`,

  `CREATE TABLE goals (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, target REAL NOT NULL, target_date TEXT,
     notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE goal_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, goal_id INTEGER NOT NULL, amount REAL NOT NULL, date TEXT NOT NULL,
     notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,

  // direction: owe (I owe them) | owed (they owe me). cash_moved: the amount itself went into or out of my cash.
  `CREATE TABLE debts (id INTEGER PRIMARY KEY AUTOINCREMENT, direction TEXT NOT NULL, name TEXT NOT NULL, principal REAL NOT NULL,
     interest TEXT NOT NULL DEFAULT 'none', rate REAL NOT NULL DEFAULT 0, start_date TEXT NOT NULL, due_date TEXT,
     payment REAL NOT NULL DEFAULT 0, pay_day INTEGER, cash_moved INTEGER NOT NULL DEFAULT 1, notes TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE debt_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, debt_id INTEGER NOT NULL, amount REAL NOT NULL, date TEXT NOT NULL,
     notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,

  `CREATE TABLE cash_checkpoints (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, amount REAL NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,

  // The day the user chose, so a payment due on the 31st returns to the 31st after February.
  `ALTER TABLE recurring_transactions ADD COLUMN anchor_day INTEGER NOT NULL DEFAULT 1`,
  `UPDATE recurring_transactions SET anchor_day = CAST(substr(next_due_date, 9, 2) AS INTEGER)`,
  `ALTER TABLE settings ADD COLUMN reminders INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE settings ADD COLUMN older_records_done INTEGER NOT NULL DEFAULT 0`,
];

// ─────────────────────────────────────────────────────────────
// v9: guided setup, unlocking with the phone's own lock
// ─────────────────────────────────────────────────────────────
export const SQL_V9 = [
  `ALTER TABLE settings ADD COLUMN phone_unlock INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE settings ADD COLUMN setup_done INTEGER NOT NULL DEFAULT 0`,
  // Anyone already using the app has no need of the guided setup.
  `UPDATE settings SET setup_done = onboarding_done`,
  // New phones start in light mode. People already set up keep what they chose.
  `UPDATE settings SET theme = 'light' WHERE onboarding_done = 0`,
];

// ─────────────────────────────────────────────────────────────
// v10: backup reminder
// ─────────────────────────────────────────────────────────────
export const SQL_V10 = [
  `ALTER TABLE settings ADD COLUMN last_backup TEXT`,
  // The reminder stays hidden before this date, after "Later".
  `ALTER TABLE settings ADD COLUMN backup_snooze TEXT`,
];
