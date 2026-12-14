# FINANCIAL OS — Enterprise Financial Management & Accounting Platform

Proper double-entry accounting platform (BDT default, Asia/Dhaka, en-BD) with multi-entity books, banking/reconciliation, sales/purchases, inventory, fixed assets/depreciation, loans, budgets, a reporting center, Financial Tables, and a Spreadsheet Studio with a safe formula engine. Everything financial. One connected system.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # accounting integrity suite (16 tests)
npm run build      # production build
```
Data persists locally in this browser (localStorage) via a service layer that mirrors the target Supabase/PostgreSQL architecture (`supabase/migrations/0001_financial_os_core.sql`). No account needed for local evaluation; configure Supabase per `.env.example` + `SECURITY.md` for production (anon key only in frontend — never service-role).

## First steps in-app
1. **Overview** → *Load labelled demo journals* (clearly marked DEMO) or start clean.
2. **Transactions** → record income/expense/transfer/purchase-on-credit/refund/loan.
3. **Accounting** → journals, general ledger, trial balance, period locking.
4. **Reports** → Balance Sheet, Income Statement, Cash Flow, aging, equity changes…
5. **Spreadsheet Studio** → *Link financial data* populates expenses-by-category from the ledger; try `=SUM(B5:B9)`.

## Integrity rules (enforced in service layer + DB migration)
Debits = Credits on every posting • Posted journals immutable (reverse to correct) • Idempotency keys block double-posting • Locked periods reject postings • Transfers are not expenses • Credit-card/supplier payments settle liabilities without double-counting • Tenant/book isolation on every line • Historical FX rates preserved • Decimal (`decimal.js`) arithmetic only — never float money math.

Docs: `ARCHITECTURE.md` · `ACCOUNTING_MODEL.md` · `DATABASE_SCHEMA.md` · `SECURITY.md` · `DEVELOPMENT_ROADMAP.md` · `IMPLEMENTATION_STATUS.md` · `CHANGELOG.md`
