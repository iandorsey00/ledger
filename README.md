# 家计 Ledger

A local-first dashboard for USD deposits and credit cards. Ledger tracks balances, categorizes posted card spending, and exports a reviewable financial snapshot for ChatGPT.

## Run

Requires Node.js 20 or later. There are no third-party runtime or development dependencies.

```sh
npm start
```

Open `http://127.0.0.1:4173`. Run tests with `npm test`.

## Import workflow

- Open **Import** and select or drop up to 30 CSV or TSV files. Use UTF-8 files with headers and one account per file. Deposit imports require a posted running or closing balance column. Each file can be up to 5 MB.
- Review the proposed columns, date range, sample balances, and destination for each file. Choose a destination or add an account in the inbox. Ambiguous numeric dates or daily row order require confirmation. Rows with blank posted balances are skipped.
- Remember confirmed columns for recurring layouts. Ledger can also remember a destination when a statement contains both a stable institution and account identifier. Common layouts alone are insufficient to identify an account.
- Repeated rows and previously imported files for the same destination are skipped. Matching balances are kept, while conflicting balances on existing dates require approval. Conflicts between files in the same batch block the batch.
- **Storage → Import history** shows recent batches and their date ranges. Undo restores prior balances and removes transactions added by the latest batch. An edit to an affected balance or card transaction blocks undo.
- **Available cash** includes checking and savings. **Total deposits** also includes CDs and other deposits. **All credit cards** shows separate liability and spending reports. Review the missing-account and carried-balance disclosures alongside balance totals.

## Credit cards

1. Choose **Add account → Credit card**. You can enter the credit limit, APR and minimum payment now or edit them from the card view.
2. Import a posted transaction CSV or TSV through **Import**. Choose the card, date and amount columns, and the sign used for purchases. Map the description, transaction type, category, and unique transaction ID if your export provides them. A running balance column is optional. For a balances-only CSV or a manual balance, enter amounts owed as positive and card credits as negative.
3. Select a card or **All credit cards** and choose 7D, 30D, 90D, YTD, 1Y, All, or Custom. Review transaction types and change spending categories in the table. Net spending includes purchases, fees and interest, less refunds. Payments, statement credits, transfers and entries awaiting review stay outside spending. The report covers recorded transactions in the selected range.

**All credit cards** combines the selected-period activity across your cards. The pies show charges before refunds by category and card, and the monthly bars stack net spending by category. A category appears below zero for a month when its refunds exceed its charges. The chart grows taller for months with more segments. Select a month to see exact category amounts. The average divides net spending by the number of months containing recorded spending or refunds, using the actual entries in partial months. A gap indicates no recorded spending or refunds. Ranges longer than 30 days add average monthly amounts by category, all using the same month count.

Open **Share** for the selected period. If both reports are available, choose **Spending** or **Balances**. Select English, Chinese, or bilingual, then choose **Export PNG**. PNGs show the reporting period and the date and time of export in UTC. Spending PNGs include the charts and averages with generic account labels. The balance report also offers CSV export.

Ledger's [interface guidelines](https://github.com/iandorsey00/guidelines/blob/main/docs/interface-guidelines.md#color-and-accent-usage) define semantic color roles. The Ledger spending palette lives in the `--spending-*` tokens in `src/styles.css`. The charts and PNG resolve colors from those same tokens. Blue remains the interface accent.

## Selected spending from deposit accounts

Choose a deposit account in **Import**, then set **Import mode** to **Selected spending only**. Map the description and signed amount, and choose the sign used by withdrawals. Search for the merchant, such as `Target`. Select the matching purchases you recognize, and select credits individually when they are purchase refunds. Recognized transfers, credit-card payoffs and other non-spending entries are excluded. A keyword narrows the review list and never imports rows on its own.

Use the checking statement as the source for a Target debit purchase. **All spending** combines selected deposit spending with credit-card spending. The selected-spending import leaves balance history intact, and overlapping files skip spending already recorded for the same account. You can use the same CSV separately for balance history. **Storage → Undo latest import** reverses the most recent batch, including any selected spending and category edits from that batch. Earlier imports remain in place.

**Recover CSV categories** restores issuer labels from a file you already imported. Select the original card CSV and review the destination, date column, amount sign and Category column. Ledger uses your saved transactions to suggest the original mapping when there is a clear match. Recovery updates matched, unedited rows without adding transactions.

**Recheck categories** uses issuer-category and merchant rules for unedited transactions in the selected period. To resolve what's left, use **Categorize groups** and group by merchant description or issuer category. A group applies to uncategorized purchases and refunds on the same card in the selected period. You can opt to remember that choice for future imports and change or remove it from **Remembered categories**. Remembered choices are stored in the encrypted vault and excluded from the ChatGPT export.

Select a category in **Spending by category** to see its transactions, or use the category filter and transaction search together. Select the **Date**, **Description**, or **Amount** column header to sort the matching transactions. Select it again to reverse the order. Check individual rows, the page checkbox, or **Select all matches**, then choose **Set category**. The picker is searchable and previews how many rows will change. Changing filters, cards, or reporting periods clears the selection. Bulk changes affect categories on the selected spending rows and preserve their transaction kinds and amounts.

Transaction IDs distinguish genuine repeated charges and deduplicate overlapping exports. When recurring exports lack IDs, Ledger treats matching posted dates, signed amounts and descriptions as the same row within a card. Map a stable ID whenever possible, especially if your card can have identical same-day charges. Keep the same column mapping and sign when reimporting.

## ChatGPT export

Choose **ChatGPT export**, review the date range and exact JSON preview, then download and attach the file in ChatGPT. By default the export reports monthly balances by account type, card spending by category, observed coverage, and entries needing review. Dollar amounts are rounded to the nearest $10. You can opt into exact amounts or anonymous account-level balances, CD maturity months, and card terms, and supply optional numeric planning context.

The export excludes account names and identifiers, issuer data from imports, transaction descriptions and references, raw rows, source filenames, and backup data. Ledger creates the export locally. Sharing the file with ChatGPT is your choice. The snapshot covers tracked balances, card activity, and selected deposit spending. Use its coverage notes and supply any additional context you choose for questions about income, taxes, investments, or other debts.

## Privacy and security

- All parsing, calculations, and encryption run in the browser. The server binds to loopback, serves only app assets, and disallows outbound app connections through its Content Security Policy.
- On first open, create a long, unique passphrase. Ledger migrates existing records for the current origin, commits the encrypted vault, and clears the old IndexedDB stores in the same transaction. Optional fictional sample balances are available on a fresh installation. Keep the same browser profile, host, and port for access to your existing data.
- The sign-in screen shows the exact address of the vault you are opening. For example, `127.0.0.1:4173`, `127.0.0.1:4174`, and `localhost:4173` have separate vaults. To switch addresses, download an encrypted backup from the original vault and restore it at the new address.
- The vault encrypts accounts, balances, normalized spending transactions, import hashes, provenance, and saved mappings together. It uses Web Crypto AES-256-GCM with a fresh random nonce and a key derived by PBKDF2-HMAC-SHA-256 using 600,000 iterations and a random salt. The passphrase and derived key are held in memory during unlock and the session respectively. Clearing the old stores does not guarantee physical erasure of prior browser database pages or backups.
- **Storage → Download backup** saves a portable authenticated `.ledger-backup` file. Keep the file outside the repository in an access-controlled location. File-based backup programs can back it up as an ordinary encrypted file. Keep the passphrase separately. Ledger cannot recover a lost passphrase.
- To restore on another browser, set up a fresh vault and choose **Storage → Restore backup**. Confirm replacement and enter the backup passphrase. Ledger validates the backup before it replaces the existing vault. Save a copy of the current vault before restoring over it.
- Encryption covers the saved vault and encrypted backup. An unlocked session, plaintext statements and exports, screen contents, malicious local software, and old plaintext copies require separate protection. **Lock Ledger** locks the current tab. Close any other unlocked tabs. Ledger keeps source filenames and raw rows in memory during import review. Mapped transaction descriptions and references are stored in the encrypted vault for review and deduplication.

Keep personal data, reports, credentials, and screenshots outside the checkout. Git ignore rules and the package allowlist are safeguards for accidental inclusion.

## Architecture

- `src/domain.js`: normalized observations, reporting boundaries, calculations
- `src/csv.js` and `src/imports.js`: statement parsing, review, mapping, deduplication, and undo
- `src/storage.js` and `src/vault.js`: IndexedDB persistence, migration, and encrypted document format
- `src/export.js`: UTF-8 CSV and deterministic 1200×860 PNG report generation
- `src/cards.js` and `src/adviser.js`: normalized card activity, spending totals, and allowlisted financial export
- `src/i18n.js`: English, Chinese, and bilingual localization resources
- `src/app.js`: interface orchestration only

The browser vault fits the current balance-focused dataset and keeps the app portable. It rewrites one encrypted snapshot per change. Revisit the adapter when transaction history warrants indexed queries and smaller writes. A native encrypted SQLite adapter merits consideration alongside any requirement for Keychain integration or native file handling.

## Development sequence

1. Extend the USD card model to support reconciled deposit transactions, reviewed splits, and cross-account transfer and card-payment matching before deriving household cash flow or net worth.
2. Keep scenario inputs and results separate from actual records. Add OFX/QFX, XLSX, text PDF, then optional local OCR as independently validated adapters.

## Release and rollback

GitHub releases mark reviewed, installable source versions. Download the source for a tagged release and run it locally with the instructions above. This repository has no build step or third-party package dependencies.

Before release, run:

```sh
npm test
git diff --check
```

If you are upgrading from 0.3.0, keep the original statements and export a summary for any account you rely on before first opening 0.4.0. Summary CSVs contain balance history and are not full backups. Use the same browser profile, host, and port for migration. After migration, download an encrypted backup and keep a vault-aware copy of Ledger available for restoration. Versions before 0.4.0 cannot read the upgraded browser database.

Before moving from a balance-only build to a build with credit cards, download an encrypted backup. Ledger opens an existing balance-only vault on the same browser origin and writes the card-capable format on the next save. To return to the balance-only build, restore a backup from before that save.
