# ARCHITECTURE
## Layers
- **Presentation:** React 19 + Vite + TypeScript + Tailwind, React Router (hash), Recharts, Lucide. Premium dark theme (#111114/#18181D/#202027), light option, mobile bottom-nav + drawer, collapsible sidebar, Ctrl+K command palette.
- **Application services (`src/store.ts`):** transaction service (income/expense/transfer/purchase-credit/supplier & card payments/refunds/loans → journal lines), invoice/bill + payment allocation, depreciation & loan-installment posting, stock movements, reconciliation sessions, automation runs, audit. All accounting writes funnel through `postJournal` — UI pages never compute balances independently.
- **Domain (`src/lib/engine.ts`):** pure functions — `validateLines` (balance, ≥2 lines, no Dr+Cr line), `balances`, `trialBalance`, `statements` (BS/IS), monthly series, depreciation (SL/declining), amortization, aging. Money via `decimal.js` (`src/lib/money.ts`), numeric semantics mirrored in Postgres `numeric(19,4)`.
- **Spreadsheet (`src/lib/formula.ts`):** tokenizer + recursive-descent parser, **no eval/Function**. 35 functions (SUM…DATEDIF, XLOOKUP/VLOOKUP/INDEX/MATCH, SUMIF(S)/COUNTIF(S)/AVERAGEIF…), ranges, `$` refs, error values (#DIV/0!, #N/A, #NAME?).
- **Infrastructure (production target):** Supabase Postgres + Auth + private Storage, RLS tenant policies, immutable-posted-journal trigger, RPC posting. Migration: `supabase/migrations/0001_financial_os_core.sql`. Local build swaps persistence for Zustand/localStorage behind the same service signatures.
## Key decisions
- Balances are always **derived from posted journal lines + opening balances** — single source of truth; reports reconcile by construction.
- Reversed journals remain in balances; the reversal journal offsets them (audit-preserving).
- Book = tenant boundary in-app (personal vs business never auto-combine); org_id + RLS in Postgres.
- ExcelJS (MIT) for XLSX, Recharts (MIT) charts, Univer evaluated but not adopted (its full feature set/licensing needs verification; custom engine chosen for license safety and no-eval guarantee).
