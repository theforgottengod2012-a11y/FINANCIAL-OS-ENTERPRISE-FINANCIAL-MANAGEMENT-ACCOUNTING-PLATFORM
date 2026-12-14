# SECURITY
Financial data = highly confidential. Defense in depth; UI hiding is never the only control.
## Controls implemented (local build)
- **Tenant/book isolation in service layer:** every journal line validated to belong to the posting book (test T12 — cross-book line rejected).
- **Idempotency keys** on every posting (T10); **locked-period rejection** (T11); **posted-journal immutability** — corrections only via reversal journals (T16 test).
- **No float money math** (decimal.js); CSV/XLSX exports prefix formula-injection cells (`= + - @`); uploads size-limited (10 MB); no bank credentials/PINs ever collected.
- **Secrets:** `.env.example` documents anon-key-only frontend; service-role key must never reach the client. No secrets in repo.
- **Audit trail:** posting, reversal, period lock/reopen, rule runs, demo load, doc/import actions recorded in Audit Logs (Settings); DB `audit_logs` mirrors this.
## Production (Supabase) requirements before real data
1. Enable Auth (email + optional MFA), session policies, login history.
2. RLS on **all** tenant tables (migration templates included for journals/accounts; extend to every table, test cross-org read denial — spec T12 at DB layer).
3. `post_journal_entry` security-definer RPC performing balance check, period lock, idempotency insert in one transaction; revoke direct journal INSERT from clients.
4. Private Storage bucket + short-lived signed URLs for documents; never public URLs.
5. Rate limiting on Edge Functions, upload type allow-lists, CSP headers, TLS only.
6. Verified backups + restore drill (Settings JSON backup is local-only; server backups via Supabase PITR + documented restore test).
## Roles
owner > admin > accountant > approver > operator > auditor (read-only) > viewer. Approval workflow Draft→Submitted→Approved→Posted is configurable in Settings; server-side enforcement required in production.
