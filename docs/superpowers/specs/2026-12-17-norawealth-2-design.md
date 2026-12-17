# NoraWealth 2.0 design

**Why:** give every naira a job on payday, then see whether net worth is growing.
**User:** one person (Nen), one Android phone, no server.

## Goals
1. Split a salary across buckets. Fixed amounts come off first, percentages share the remainder, "left to allocate" counts to 0. Last month's plan carries forward.
2. Income and expenses in one searchable list, measured against the plan.
3. Stocks: average cost, realised and unrealised gain, fees, dividends, driven by trades. Mutual funds: deposits, withdrawals, current value.
4. Debts both ways: interest, repayments, payoff date, smallest-first vs highest-interest-first.
5. Savings goals; on-device due reminders.
6. Month and year summary of all of it on screen, as Excel and as PDF.
7. Backup that works, with validation before restore. Existing data upgraded in place.

## Non-goals
Bank sync, live prices, cloud accounts, multi-currency.

## Anti-goals
Losing or silently changing any 1.x record. Showing a number the user cannot trace.

## Approaches
- **Rebuild the screens on the existing Expo + SQLite project (chosen).** Same package id, so it installs over 1.x and upgrades the database.
- New app from scratch: cleaner, but a new install cannot read the old app's private data.
- Windows desktop app: easier printing, but spending is captured on the phone.

## Rules that matter
- **Definitions.** Net worth = cash + investments + savings goals + owed to me - what I owe.
- **Cash** = last balance the user typed in, plus or minus everything recorded since. Until one is typed, cash is "not set" and left out.
- **Bucket actuals:** spend buckets = expenses in their categories; Debt = repayments; Savings = net goal contributions; Investments = buys and deposits less sells and withdrawals.
- **Average cost** includes buy fees. Selling leaves average cost unchanged. Cannot sell more than held on that date.
- **Interest:** none; one-time (% of amount, added on day one); monthly on the remaining balance (yearly rate / 12). Monthly interest lands on each monthly anniversary, before a payment made that day.
- **Legacy trades:** 1.x trades never changed the holding, so the 1.x holding becomes an "opening" entry and old trades stay visible but are not counted.
- **Older database file:** before 4 April 2026 the app used `nonorahwealth.db`. If it holds records, offer to merge, skipping exact duplicates. Old recurring items arrive paused.
- **PIN reset:** 1.x said it deleted data but did not, so anyone could walk past the PIN. Now: unlock with the phone's own screen lock.

## Look
Familjen Grotesk (has the naira sign and equal-width digits). Deep green #0F4D3A, gold #E5A823. Mark: an N cut by the naira bar, the bar split along the N's diagonal. That slanted cut is the one signature element and returns as the salary band.
