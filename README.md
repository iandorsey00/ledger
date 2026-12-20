# 家计 Ledger

A privacy-focused, local-first balance dashboard. The dashboard opens on Total deposits, with separate account histories, an Available cash view, manual balance observations, a statement import inbox, and summary PNG/CSV export.

## Run

Requires Node.js 20 or later. There are no third-party runtime or development dependencies.

```sh
npm start
```

Open `http://127.0.0.1:4173`. Run tests with `npm test`.

## Import workflow

- Open **Import** and select or drop up to 30 CSV or TSV files. Use UTF-8 files with headers, one account per file, and a posted running or closing balance column. Each file can be up to 5 MB.
- Review the proposed columns, date range, sample balances, and destination for each file. Choose a destination or add an account in the inbox. Ambiguous numeric dates or daily row order require confirmation. Rows with blank posted balances are skipped.
- Remember confirmed columns for recurring layouts. Ledger can also remember a destination when a statement contains both a stable institution and account identifier. Common layouts alone are insufficient to identify an account.
- Exact file duplicates are skipped. Matching balances are kept, while conflicting balances on existing dates require approval. Conflicts between files in the same batch block the batch. Unrelated dates remain intact.
- **Storage → Import history** shows recent batches and their account date ranges. Undo the latest batch to restore the prior balances. Undo stops if a later manual edit would be overwritten.
- The dashboard currently supports USD deposit accounts. Available cash includes Checking and Savings. Total deposits also includes CDs and other deposit accounts. Review missing-account and carried-balance disclosures alongside these totals.

## Privacy and security

- All parsing, calculations, and encryption run in the browser. The server binds to loopback, serves only app assets, and disallows outbound app connections through its Content Security Policy.
- On first open, create a long, unique passphrase. Ledger migrates existing records for the current origin, commits the encrypted vault, and clears the old IndexedDB stores in the same transaction. Optional fictional sample balances are available on a fresh installation. Keep the same browser profile, host, and port for access to your existing data.
- The vault encrypts accounts, balances, import hashes, provenance, and saved mappings together. It uses Web Crypto AES-256-GCM with a fresh random nonce and a key derived by PBKDF2-HMAC-SHA-256 using 600,000 iterations and a random salt. The passphrase and derived key are held in memory during unlock and the session respectively. Clearing the old stores does not guarantee physical erasure of prior browser database pages or backups.
- **Storage → Download backup** saves a portable authenticated `.ledger-backup` file. Keep the file outside the repository in an access-controlled location. File-based backup programs can back it up as an ordinary encrypted file. Keep the passphrase separately. Ledger cannot recover a lost passphrase.
- To restore on another browser, set up a fresh vault and choose **Storage → Restore backup**. Confirm replacement and enter the backup passphrase. Ledger validates the backup before it replaces the existing vault. Save a copy of the current vault before restoring over it.
- Encryption covers the saved vault and encrypted backup. An unlocked session, plaintext statements and summary exports, screen contents, malicious local software, and old plaintext copies require separate protection. **Lock Ledger** locks the current tab. Close any other unlocked tabs. Source filenames and raw transaction rows are used only for in-memory import review.

Keep personal data, reports, credentials, and screenshots outside the checkout. Git ignore rules and the package allowlist are safeguards for accidental inclusion.

## Architecture

- `src/domain.js`: normalized observations, reporting boundaries, calculations
- `src/csv.js` and `src/imports.js`: statement parsing, review, mapping, deduplication, and undo
- `src/storage.js` and `src/vault.js`: IndexedDB persistence, migration, and encrypted document format
- `src/export.js`: UTF-8 CSV and deterministic 1200×860 PNG report generation
- `src/i18n.js`: English, Chinese, and bilingual localization resources
- `src/app.js`: interface orchestration only

The browser vault fits the current balance-focused dataset and keeps the app portable. It rewrites one encrypted snapshot per change. Revisit the adapter when transaction history warrants indexed queries and smaller writes. A native encrypted SQLite adapter merits consideration alongside any requirement for Keychain integration or native file handling.

## Development sequence

1. The inbox and encrypted vault establish the import and persistence boundaries. The current model records balance observations. It does not reconcile transactions or produce a full household financial picture.
2. Add a normalized, currency-aware transaction model with source IDs, rule explanations, reviewed split transactions, and transfer/card-payment matching. Use synthetic statements to verify reconciliation before deriving cash flow, net worth, or spending metrics.
3. Build analytics from reconciled data and publish calculation definitions and completeness alongside each result. Then use explicit, versioned aggregate allowlists for disclosure-tiered AI reports, with exact previews and privacy regression tests.
4. Keep scenario inputs and results separate from actual records. Add OFX/QFX, XLSX, text PDF, then optional local OCR as independently validated adapters.

## Release and rollback

GitHub releases mark reviewed, installable source versions. Download the source for a tagged release and run it locally with the instructions above. This repository has no build step or third-party package dependencies.

Before release, run:

```sh
npm test
git diff --check
```

If you are upgrading from 0.3.0, keep the original statements and export a summary for any account you rely on before first opening 0.4.0. Summary CSVs contain balance history and are not full backups. Use the same browser profile, host, and port for migration. After migration, download an encrypted backup and keep a vault-aware copy of Ledger available for restoration. Versions before 0.4.0 cannot read the upgraded browser database.
