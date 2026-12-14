# ACCOUNTING MODEL
## Chart of accounts (default, fully editable)
Assets (1000 Cash, 1010 Petty Cash, 1020 Bank Operating, 1030 Bank Savings, 1040 MFS, 1050 AR, 1060 Inventory, 1070 Prepaid, 1100 Fixed Assets, 1110 Accum. Depreciation contra) · Liabilities (2000 AP, 2010 Credit Card, 2020/2030 Loans, 2040 Tax Payable, 2050 Output VAT, 2060 Input VAT) · Equity (3000 Capital, 3010 Retained Earnings, 3020 Opening Balance Equity) · Income (4000 Sales, 4010 Salary, 4020 Interest, 4030 Other, 4040 FX Gain) · Expenses (5000 COGS, 5010 Groceries, 5020 Rent, 5030 Utilities, 5040 Transport, 5050 Food, 5060 Salary, 5070 Interest, 5080 Depreciation, 5090 Office/Equipment, 5100 Tax, 5110 FX Loss, 5120 Other).
Normal balance: Assets/Expenses debit; Liabilities/Equity/Income credit. Accounts carry currency, subtype (bank/cash/receivable…), opening balance, active flag, parent (schema-level).
## Posting rules by transaction type
| Type | Debit | Credit |
|---|---|---|
| Expense | Expense category | Bank/Cash |
| Income / Salary | Bank/Cash | Income |
| Transfer | Destination account | Source account (never expense) |
| Purchase on credit | Expense/Asset | Accounts Payable |
| Supplier payment | Accounts Payable | Bank |
| Credit-card payment | Credit Card Liability | Bank (no re-expensing) |
| Invoice | Accounts Receivable (+ tax→2050) | Sales Revenue |
| Customer payment | Bank | Accounts Receivable |
| Refund | Bank/Cash | Expense (linked to original txn id) |
| Loan received | Bank | Loan liability |
| Loan installment | Loan principal + Interest Expense | Bank |
| Depreciation | Depreciation Expense | Accumulated Depreciation |
| Stock receipt/issue | Inventory / COGS | Expense-offset / Inventory |
| Opening balances | Assets | Opening Balance Equity |
## Periods & closing
Monthly periods per book (FY configurable, default Dhaka/July start in seed). Locking a period blocks posting (service + DB); reopening is audited. Year-end: post closing journal (Income/Expense → Retained Earnings), lock all periods.
## Basis & FX
Books carry `basis` (accrual default; cash-basis = reporting view over bank-line journals, underlying postings unchanged). FX transactions store currency, rate, and BDT functional amount at posting; historical rates never recalculated.
## Tax
Configurable per-document tax rate → 2050 (output) / 2060 (input). **No BD statutory rates are hardcoded** — populate only from a qualified accountant's verified configuration.
