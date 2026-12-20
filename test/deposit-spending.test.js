import test from 'node:test';
import assert from 'node:assert/strict';
import { financialSnapshot } from '../src/adviser.js';
import { summarizeCardSpending } from '../src/cards.js';
import { depositSpendingKey, depositSpendingType } from '../src/deposit-spending.js';
import { applyImport, previewImportFile, readStatement, undoLastImport } from '../src/imports.js';
import { validateVault } from '../src/vault.js';

const checking = { id: 'checking', name: 'Private checking', type: 'checking', currency: 'USD' };
const card = { id: 'credit', name: 'Private card', type: 'credit', currency: 'USD' };
const fresh = () => ({ version: 2, accounts: [checking, card], observations: [], imports: [], mappings: [], transactions: [] });
const depositHeader = 'Posting Date,Description,Amount,Type,Balance,Transaction ID';
const target = '2026-02-01,TARGET DEBIT CRD 0000,-35.50,ACH_DEBIT,964.50,target-1';
const payment = '2026-02-02,CHASE CREDIT CRD AUTOPAY,-200.00,ACH_DEBIT,764.50,pay-1';
const transfer = '2026-02-03,Online Transfer to Savings,-40.00,ACCT_XFER,724.50,xfer-1';
const otherPurchase = '2026-02-04,Another merchant,-10.00,DEBIT_CARD,714.50,other-1';
const refund = '2026-02-05,TARGET DEBIT CRD RETURN,5.50,ACH_CREDIT,720.00,refund-1';
const payroll = '2026-02-06,Payroll deposit,1000.00,ACH_CREDIT,1720.00,payroll-1';
const later = '2026-02-07,TARGET DEBIT CRD 0000,-20.00,ACH_DEBIT,1700.00,target-2';
const importedAt = '2026-02-10T00:00:00Z';
const range = { startDate: '2026-02-01', endDate: '2026-02-28' };

async function file(header, rows, accountId) {
  const bytes = new TextEncoder().encode([header, ...rows].join('\n'));
  return { ...await readStatement(bytes, []), accountId, sign: 'negative' };
}

function selectSpending(statement, ...ids) {
  return { ...statement, depositMode: 'spending', selectedSpending: new Set(ids.map(sourceId => depositSpendingKey({ sourceId }))) };
}

test('selected deposit activity counts once alongside card spending and reverses independently of balances', async () => {
  const state = fresh();
  const statement = await file(depositHeader, [target, payment, transfer, otherPurchase, refund, payroll], checking.id);
  applyImport(state, [statement], 'balance', importedAt);
  const observations = structuredClone(state.observations);
  assert.equal(state.transactions.length, 0);
  assert.equal(observations.at(-1).balance, 1720);

  const cardFile = await file('Date,Description,Amount,Type,Category', [
    '2026-02-01,Sample card purchase,-110.00,Sale,Groceries', '2026-02-02,Online Payment,200.00,Payment,'
  ], card.id);
  applyImport(state, [cardFile], 'credit', importedAt);

  const selection = selectSpending(statement, 'target-1', 'refund-1', 'pay-1', 'xfer-1', 'payroll-1');
  assert.equal(previewImportFile(selectSpending(statement), checking).issue, 'depositSpendingSelectionNeeded');
  const preview = previewImportFile(selection, checking);
  assert.deepEqual(preview.candidates.map(row => row.sourceId), ['target-1', 'other-1', 'refund-1']);
  assert.deepEqual(preview.transactions.map(row => row.kind), ['purchase', 'refund']);
  assert.equal(preview.excluded, 3);
  assert.equal(applyImport(state, [selection], 'spending', importedAt).depositSpendingImported, true);
  assert.deepEqual(state.observations, observations);
  assert.equal(state.imports.at(-1).files[0].kind, depositSpendingType);
  assert.equal(summarizeCardSpending(state.transactions).netSpending, 140);
  assert.equal(summarizeCardSpending(state.transactions).payments, 200);
  assert.equal(applyImport(state, [selection], 'repeat', importedAt).imported, 0);
  const snapshot = financialSnapshot(state, range, { exact: true, details: true });
  assert.equal(snapshot.selected_period_card_spending.net_spending, 110);
  assert.equal(snapshot.selected_period_deposit_spending.net_spending, 30);
  assert.equal(snapshot.selected_period_combined_spending.net_spending, 140);
  assert.equal(snapshot.card_coverage[0].cards_with_rows, 1);
  assert.equal(snapshot.monthly[0].combined_spending.net_spending, 140);
  assert.equal(JSON.stringify(snapshot).includes('TARGET DEBIT'), false);
  assert.doesNotThrow(() => validateVault(state));
  state.transactions.at(-1).edited = true;
  assert.equal(undoLastImport(state), true);
  assert.deepEqual(state.observations, observations);
  assert.equal(summarizeCardSpending(state.transactions).netSpending, 110);
});

test('the same and overlapping checking files can supply more selected rows without double-counting', async () => {
  const state = fresh();
  const initial = await file(depositHeader, [target, payment, refund], checking.id);
  applyImport(state, [selectSpending(initial, 'target-1')], 'first', importedAt);
  const expanded = await file(depositHeader, [target, refund, later], checking.id);
  applyImport(state, [selectSpending(expanded, 'target-1', 'target-2')], 'overlap', importedAt);
  applyImport(state, [selectSpending(initial, 'refund-1')], 'refund', importedAt);
  assert.deepEqual(state.transactions.map(row => row.sourceId), ['target-1', 'target-2', 'refund-1']);
  const preview = selectSpending(initial, 'pay-1');
  assert.throws(() => applyImport(state, [preview], 'excluded', importedAt), /depositSpendingSelectionNeeded/);
  applyImport(state, [initial], 'balance', importedAt);
  assert.equal(state.observations.length, 3);
  assert.equal(undoLastImport(state), true);
  assert.equal(state.transactions.length, 3);
  assert.equal(state.observations.length, 0);
  assert.equal(undoLastImport(state), true);
  assert.equal(summarizeCardSpending(state.transactions).netSpending, 55.5);
  assert.doesNotThrow(() => validateVault(state));
});

test('vendor bills can be selected while identified credit card payoffs are omitted', async () => {
  const statement = await file(depositHeader, [
    '2026-02-01,Example Electric online payment,-40.00,ACH_DEBIT,1000.00,utility',
    '2026-02-02,TARGET REDCARD WEB PAYMENT,-80.00,ACH_DEBIT,920.00,credit-payoff',
    '2026-02-03,TARGET DEBIT CRD ACH PAYMENT,-30.00,ACH_DEBIT,890.00,merchandise',
    '2026-02-04,Online payment 0099,-100.00,ACH_DEBIT,790.00,online-payoff'
  ], checking.id);
  const preview = previewImportFile(selectSpending(statement, 'utility', 'credit-payoff', 'merchandise', 'online-payoff'), checking);
  assert.deepEqual(preview.transactions.map(row => row.sourceId), ['utility', 'merchandise']);
  assert.equal(preview.excluded, 2);
});
