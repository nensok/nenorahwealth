# CLAUDE.md

NoraWealth: offline personal finance app. Expo SDK 54 (runs in Expo Go 54.0.8), React Native 0.81, TypeScript strict, React Compiler on (no manual `useMemo`/`useCallback`), typed routes.

Commands: `npm test`, `npm run typecheck`, `npx expo lint`, `npx expo start`.

## Structure
- `lib/core/`: pure maths, no Expo imports. `derive.ts` turns a Snapshot into every figure on screen.
- `lib/db/`: `schema.ts` (v1 to v7 frozen, `SQL_V8` is 2.0, `SQL_V9` adds guided setup, `SQL_V10` the backup reminder), `migrations.ts`, `repo.ts` (all reads and writes), `older.ts` (records left in the pre-April 2026 file).
- `lib/reports/build.ts`: one report model, used by the Reports screen, `lib/export/excel.ts` and `lib/export/pdf.ts`.
- `lib/app/`: theme, PIN, reminders, dialogs. `components/ui.tsx`, `components/figures.tsx`: the design system. See `design/README.md`.
- `stores/app.ts`: the only store. Holds the Snapshot. Every change goes through `write()`, which reloads it.

## Rules
- In screens whose record may be missing (`new` forms, or just deleted), never write `record!.field` inside a function: React Compiler then reads the field on every render and the screen crashes. Guard with `if (!record) return`.
- First run: `(start)/welcome` (intro, name), `(start)/pin`, `(start)/setup` (salary, split, cash, bills, debts, investments). `saveSetup` writes it all in one transaction.
- Never edit a released migration. Add a new version step, with a test in `tests/db.test.ts`.
- Live database file is `nenorahwealth.db`. Always use `DB_NAME` from `lib/db/client.ts`. 1.x broke backups by writing the name twice.
- Keep `com.nensok.nenorahwealth` and the Expo project id. Changing either orphans the user's data.
- Dates are local `YYYY-MM-DD` strings. Never `toISOString()`.
- Derived figures are never stored.
- Check `checkTrades` before any change to a stock's history (`changeTrade` does).
