# NoraWealth 2.0 implementation plan

**Goal:** implement the 2.0 design on the existing Expo 55 project.
**Architecture:** pure maths in `lib/core` (no Expo imports), SQL in `lib/db`, one report builder feeding screen, Excel and PDF. The store holds a snapshot of the whole database and reloads it after every write; screens derive figures from it.
**Spec:** ../specs/2026-12-17-norawealth-2-design.md

## Constraints
Package id `com.nensok.nenorahwealth` and Expo project id unchanged. Live database stays `nenorahwealth.db`. Migrations run in a transaction and fail loudly.

## Review focus
1. Month ends: an item due on the 31st must not drift to the 3rd.
2. Salary smaller than fixed shares: show the shortfall, never negative shares.
3. Repayment smaller than interest: say it never clears, do not loop.
4. Restoring a file that is not a NoraWealth backup: refuse, keep current data.
5. Deleting a buy that a later sell depends on: refuse.

## Tasks
- [x] 1 Brand assets `design/mark.py`
- [x] 2 `lib/core/{dates,money,allocation,holdings,debts}.ts` + tests
- [x] 3 Schema v8, upgrade from v7, legacy merge + tests
- [x] 4 `lib/db/repo.ts`, `lib/reports/build.ts` + tests
- [x] 5 Design tokens and components
- [x] 6 Screens
- [x] 7 Excel, PDF, backup, reminders
- [x] 8 Run in browser, Android bundle, read every export
