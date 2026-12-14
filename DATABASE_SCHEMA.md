# DATABASE SCHEMA
PostgreSQL (Supabase) migration: `supabase/migrations/0001_financial_os_core.sql`. Money `numeric(19,4)`; FX `numeric(19,8)`.
## Tables
organizations, organization_members (role enum incl. auditor/viewer), legal_entities, financial_books · chart_of_accounts (book_id+code unique, parent FK, normal_balance check) · fiscal_years, accounting_periods (locked) · journal_entries (book+number unique, `idempotency_key UNIQUE`, status draft/posted/reversed, reversal_of FK, source_kind/id) · journal_lines (debit XOR credit check, ≥0) · transactions (journal FK, fx) · customers, suppliers, invoices, supplier_bills · budgets/budget_lines, fixed_assets, loans, products · workbooks (jsonb cells), documents, audit_logs, automation_rules, exchange_rates.
## Integrity in DB
- Trigger `block_posted_journal_mutation`: posted journals cannot be deleted or edited except status→reversed via reversal flow.
- CHECK constraints on lines; FKs everywhere; indexes on journal_lines(account), journals(book,date), accounts(book).
- RLS enabled with org-membership policies (`tenant_journals`, `tenant_accounts` templates — replicate per table on rollout).
## Local build mapping
Zustand store mirrors these entities 1:1 (accounts, journals+lines, txns, periods, parties, invoices/payments, budgets, assets, loans, products, workbooks, docs, rules, recons, audit) persisted under `financial-os-v1`. Export/Restore in Settings produces/consumes full JSON backup of this shape. Migration to Supabase = apply SQL, generate types, swap store persistence adapter for PostgREST/RPC (`post_journal_entry` RPC to enforce balance+idempotency+period-lock atomically server-side).
