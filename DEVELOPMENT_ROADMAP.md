# DEVELOPMENT ROADMAP
## Delivered (this milestone)
- **P0–P1 Foundation:** Vite/React/TS/Tailwind shell, premium dark design system, collapsible sidebar + mobile drawer/bottom-nav, Ctrl+K palette, multi-book switching (Personal/Business isolated), settings (theme/density/locale/currency/role), audit log, JSON backup/restore.
- **P2 Accounting engine:** CoA seed (27 accounts), balanced journal posting with idempotency + period locks + reversal, GL with running balances, trial balance, period management, opening balances.
- **P3 Financial mgmt:** transaction service (8 types, FX), banking accounts + CSV statement import staging + amount auto-match + saved recon sessions.
- **P4 Commercial:** customers/suppliers, invoices/bills with tax lines → journals, payment allocation with overpay guard, AR/AP aging.
- **P5 Advanced:** budgets (actual-vs-budget from journals), loans (amortization, principal/interest split), fixed assets + depreciation posting, inventory movements posting to GL.
- **P6 Reporting:** dashboard KPIs/charts from ledger, Balance Sheet, Income Statement, Cash Flow (direct, bank-line classified), Trial Balance, GL, aging, equity changes, inventory/asset/loan/tax reports; CSV/XLSX/print export.
- **P7 Spreadsheet:** Studio grid (edit/format/find-replace/fill/import-export CSV+XLSX/print, multi-sheet/workbook CRUD) + safe formula engine (35 functions, no eval) + ledger link; Financial Tables (4 datasets, search/sort/saved views/CSV, posted records read-only).
- **P8–P9:** automation rules (trigger catalog, idempotent runs, logs), documents (metadata + limits; production = private storage), PWA manifest, responsive mobile patterns.
## Next (production hardening)
1. Supabase adapter: apply migration, Auth+MFA, RLS all tables, `post_journal_entry` RPC, generated types; replace localStorage persistence.
2. IndexedDB offline drafts + sync conflict UI; service worker caching.
3. XLSX statement import (ExcelJS parser in Banking), bulk import mapper with staging validation (currently staged preview + guided posting).
4. Approval workflow enforcement server-side; intercompany/elimination; payroll module; cash-basis report switch; consolidated multi-entity reporting.
5. E2E tests (Playwright), visual regression, backup/restore drill against Postgres.
