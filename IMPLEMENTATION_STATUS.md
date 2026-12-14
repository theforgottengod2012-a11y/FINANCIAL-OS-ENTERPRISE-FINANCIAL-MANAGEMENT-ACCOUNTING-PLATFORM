# IMPLEMENTATION STATUS
Last verified: `npx tsc --noEmit` clean · `npx vitest run` **16/16 passed** · `npm run build` see CHANGELOG.

## ✅ Completed & tested (service-layer, local persistence)
- App shell, premium dark/light theme, sidebar collapse, mobile drawer + bottom nav, Ctrl+K command palette, book switching (Personal/Business isolated), settings, audit trail, JSON backup/restore.
- Chart of Accounts (27 seeded accounts, CRUD-ish activate/deactivate/add, balances from ledger).
- Double-entry engine: balanced posting, ≥2 lines, Dr≠Cr line guard, idempotency, period-lock rejection, cross-book isolation, reversal journals, immutability semantics.
- General Ledger (running balances, filters, CSV), Trial Balance (balanced check), Journals list with line drill-down, period lock/reopen.
- Transactions: expense/income/transfer/purchase-credit/supplier-payment/credit-card-payment/refund(linked)/loan-received; FX rate+BDT amount preserved.
- Banking: bank/cash cards, CSV statement staging, amount-based suggested matches, manual accept, saved recon sessions/history.
- Sales/Purchases: parties, invoices/bills (+configurable tax→2050/2060), payments with outstanding guard, AR/AP aging incl. overdue flags.
- Budgets (actual vs budget from journals, % used, over-budget flag), Loans (amortization schedule, principal/interest split posting), Fixed Assets (SL/declining depreciation posting), Inventory (products, stock movements→GL, value vs 1060 check shown).
- Dashboard (KPIs, 6-month income/expense chart, bank balances, recent journals — all ledger-derived, DEMO-labelled seed available on demand).
- Reports: Balance Sheet, Income Statement, Cash Flow (direct), Trial Balance, GL pointer, AR/AP Aging, Equity Changes, Inventory Valuation, Asset Register, Loan Statements, Tax Summary, Budget vs Actual; CSV/XLSX/print.
- Spreadsheet Studio: multi-workbook/sheet CRUD, grid edit, formats (bold/fill/number), find-replace, fill-down formula, clear range, CSV import/export, XLSX export, print; formula engine (35 fns, ranges, $ refs, IFERROR/SUMIF/XLOOKUP…, error values, no eval); ledger link (expenses by category snapshot + SUM formula).
- Financial Tables: transactions/journals/accounts/invoices datasets, search, sort toggle, saved views, bulk select, CSV export; posted records read-only by design.
- Documents (upload metadata, 10 MB guard), Automation rules (7 triggers, run/duplicate/log), Data Management import staging preview.
- PWA manifest + installable shell metadata.

## 🟡 Partial (works locally; production adapter pending)
- Persistence: localStorage behind service signatures mirroring Postgres schema; Supabase migration provided but not yet applied (no credentials configured — see `.env.example`).
- Bank import: CSV fully; XLSX via Spreadsheet import→CSV path (direct XLSX statement parser is roadmap).
- Import Center: staging+validation preview; guided posting via Transactions (bulk mapper is staged roadmap item) — deliberately never silently posts.
- Documents: metadata + validation locally; private Storage + signed URLs pending Supabase.
- Approval workflow: configurable flag + roles in settings; server enforcement pending.
- Offline: PWA manifest only; IndexedDB draft queue + sync conflict UI pending.

## ⛔ Not implemented
Payroll module, intercompany eliminations/consolidation, cash-basis report toggle UI (basis field exists), Univer-grade extras (pivot charts, conditional formatting rules UI), E2E/visual tests, server-side verified backups.

## Tests (src/accounting.test.ts — all passing)
T1 expense ৳1,500 · T2 transfer ৳10,000 no expense · T3 salary ৳50,000 · T4 credit purchase ৳30,000 · T5 supplier payment settles AP, no duplicate · T6 credit-card settlement no double-count · T7 invoice+partial payment (overpay rejected) · T8 refund linked · T9 FX USD→BDT rate preserved · T10 idempotency double-post blocked · T11 locked period rejected · T12 cross-book isolation · T13 spreadsheet SUM matches ledger, journals unmutated · T14 backup JSON round-trip · T15 recon matched/unmatched · + reversal offsets to zero & formula-engine safety.
