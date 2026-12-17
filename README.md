# NoraWealth 2.0

Split your salary, track your spending, clear your debts and see what you own. Runs entirely on the phone: one SQLite file, no server, no account.

## What it does

- **Home:** what is left to spend this month, net worth, and what is coming up.
- **Plan:** split a salary into buckets. Fixed amounts come off first, percentages share the rest. Last month's plan carries forward. Category limits sit alongside.
- **Money:** income and expenses in one list, searchable across every month. Regular items record themselves when due.
- **Wealth:** stocks (average cost, fees, realised gains, dividends), mutual funds (deposits, withdrawals, value) and savings goals. Prices are typed in.
- **Debts:** what you owe and what is owed to you, with interest, payoff dates and a comparison of ways to clear them.
- **Reports:** any month or year, on screen, as Excel or as PDF.
- **Back up and restore:** one file, checked before anything is replaced. Version 1 backups work. This is the only backup: Android's automatic copy to Google Drive is switched off (`allowBackup` in `app.json`), so records leave the phone only when you send them. Home asks for a backup when the last one is more than 14 days old.

- **First run:** a short introduction, a PIN, then guided entry of your salary, its split, cash, regular payments, debts and investments. Any step can be skipped.

## Run it

```bash
npm install
npx expo start          # development
npm test                # calculations, upgrade and reports (Node 22.5 or newer)
npm run typecheck
npm run build:apk       # installable Android file, through your Expo account
```

`npm run web` opens a browser preview. It is for looking at screens; keep real records on the phone.

## Upgrading from version 1

Install the new build **over** the old app. Do not uninstall first: that erases the records. The upgrade runs in one transaction, and a copy of the version 1 records is kept (Back up and restore, "Save that copy").

- Each 1.x holding becomes an "opening holding". Trades logged in 1.x are kept but not counted, because in 1.x they never changed the holding.
- Before 4 April 2026 the app used a file called `nonorahwealth.db`. If it holds records that are missing, Home offers to add them.

## How figures are worked out

See `docs/superpowers/specs/2026-12-17-norawealth-2-design.md`, section "Rules that matter".
