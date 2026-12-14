# CHANGELOG
## 2026-12-14 — Initial functional milestone (Phases 0–9 local build)
- Scaffolded Vite + React + TypeScript + Tailwind app; premium dark design system, responsive shell (sidebar/mobile/command palette).
- Delivered double-entry accounting engine (CoA, journals, GL, trial balance, periods, reversals) with decimal arithmetic, idempotency, period locks, tenant isolation.
- Delivered transactions, banking/reconciliation, sales/purchases/aging, budgets, loans, fixed assets/depreciation, inventory, reporting center, dashboard analytics.
- Delivered Spreadsheet Studio (safe 35-function formula engine, no eval) + Financial Tables, documents metadata, automation rules, import staging, JSON backup/restore, PWA manifest.
- Supabase/PostgreSQL migration `0001_financial_os_core.sql` with RLS templates + posted-journal immutability trigger.
- Tests: 16/16 vitest accounting-integrity tests passing; TypeScript clean; production build verified.
- Known limits tracked in IMPLEMENTATION_STATUS.md (Supabase adapter, XLSX statement parser, IndexedDB sync, payroll — roadmap, not faked).
