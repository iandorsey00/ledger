import test from 'node:test';
import assert from 'node:assert/strict';
import { financialSnapshot } from '../src/adviser.js';
import { summarizeCardSpending } from '../src/cards.js';
import { combineDepositObservations } from '../src/domain.js';
import { applyImport, previewImportFile, readStatement, undoLastImport } from '../src/imports.js';
import { validateVault } from '../src/vault.js';

const deposit = { id: 'personal-deposit-id', name: 'Private deposit name', type: 'checking', currency: 'USD' };
const card = { id: 'personal-card-id', name: 'Private card name', type: 'credit', currency: 'USD', apr: 26.99, creditLimit: 7503, minimumPayment: 73.25 };
const fresh = () => ({ version: 2, accounts: [deposit, card], observations: [], transactions: [], mappings: [], imports: [] });
const header = 'Posting Date,Description,Amount,Type,Category,Transaction ID';
const purchase = '2026-01-12,Fictional sensitive merchant,-19.05,Sale,Groceries,secret-reference-id';
const payment = '2026-01-15,Automatic Payment,100,Payment,,p1';
const refund = '2026-01-16,Fictional refund,3.10,Return,Groceries,r1';
const importedAt = '2026-02-01T00:00:00Z';
const encode = text => new TextEncoder().encode(text);
const statement = async (rows, id = card.id) => ({
  ...await readStatement(encode([header, ...rows].join('\n')), []), accountId: id, sign: 'negative'
});

test('card CSV retries and overlapping exports ignore duplicate rows', async () => {
  const state = fresh();
  const first = await statement([purchase, purchase, payment]);
  assert.equal(first.duplicateRows, 1);
  assert.deepEqual(applyImport(state, [first], 'first', importedAt), { imported: 1, duplicates: 0 });
  const repeated = await statement([payment, purchase]);
  assert.deepEqual(applyImport(state, [repeated], 'repeat', importedAt), { imported: 0, duplicates: 1 });
  assert.equal(state.imports.length, 1);
  const sameChargeNewId = purchase.replace('secret-reference-id', 'another-reference');
  const later = await statement([purchase, refund, sameChargeNewId, sameChargeNewId]);
  applyImport(state, [later], 'later', importedAt);
  assert.deepEqual(summarizeCardSpending(state.transactions), {
    transactionCount: 4, reviewCount: 0, charges: 38.1, refunds: 3.1, payments: 100, netSpending: 35,
    categories: [{ category: 'groceries', amount: 35 }]
  });
  assert.doesNotThrow(() => validateVault(state));
  const conflictingId = await statement([purchase.replace('-19.05', '-20.00')]);
  assert.throws(() => applyImport(state, [conflictingId], 'conflict', importedAt), /cardIdConflict/);
  assert.equal(state.transactions.length, 4);
  assert.equal(undoLastImport(state), true);
  assert.equal(state.transactions.length, 2);
  state.transactions[0].edited = true;
  assert.throws(() => undoLastImport(state), /undoConflict/);
});

test('card rows without IDs deduplicate in a batch and ambiguous credits remain for review', async () => {
  const state = fresh();
  const row = '2026-01-12,Fictional sensitive merchant,-19.05,Sale,Groceries,';
  const first = await statement([row]);
  const second = await statement([row, '2026-01-20,Adjustment,10,Credit,,']);
  assert.deepEqual(applyImport(state, [first, second], 'first', importedAt), { imported: 2, duplicates: 0 });
  assert.equal(state.transactions.length, 2);
  const totals = summarizeCardSpending(state.transactions);
  assert.equal(totals.reviewCount, 1);
  assert.equal(totals.netSpending, 19.05);
  assert.equal(previewImportFile({ ...first, sign: '' }, card).issue, 'cardSignNeeded');
});

test('an overlapping statement can supply missing transaction IDs without duplicating charges', async () => {
  const state = fresh();
  const unidentified = purchase.replace('secret-reference-id', '');
  applyImport(state, [await statement([unidentified])], 'anonymous', importedAt);
  state.transactions[0].category = 'shopping';
  state.transactions[0].edited = true;
  const another = purchase.replace('secret-reference-id', 'another-reference');
  applyImport(state, [await statement([purchase, another])], 'identified', importedAt);
  assert.equal(state.transactions.length, 2);
  assert.equal(state.transactions[0].category, 'shopping');
  assert.equal(state.transactions[0].sourceId, 'secret-reference-id');
  assert.doesNotThrow(() => validateVault(state));
  assert.equal(undoLastImport(state), true);
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].sourceId, undefined);
  assert.equal(state.transactions[0].category, 'shopping');
  assert.doesNotThrow(() => validateVault(state));
});

test('deposit CSV repeated rows leave the daily close and provenance stable', async () => {
  const state = fresh();
  const lines = ['Date,Balance', '2026-01-01,12.00', '2026-01-01,15.00', '2026-01-01,12.00', '2026-01-02,16.00'];
  async function file(lines) { return { ...await readStatement(encode(lines.join('\n')), []), accountId: deposit.id }; }
  applyImport(state, [await file(lines)], 'first', importedAt);
  assert.deepEqual(state.observations.map(row => row.balance), [15, 16]);
  assert.equal(applyImport(state, [await file(lines.filter((_, index) => index !== 3))], 'duplicate', importedAt).imported, 0);
  assert.equal(state.imports.length, 1);
});

test('pre-card vault data upgrades and card balances stay out of deposit totals', () => {
  const old = { version: 1, accounts: [deposit], observations: [{ accountId: deposit.id, date: '2026-01-01', balance: 200 }], imports: [], mappings: [] };
  const upgraded = validateVault(old);
  assert.equal(old.version, 1);
  assert.deepEqual(upgraded, { ...old, version: 2, transactions: [] });
  assert.equal(combineDepositObservations([...old.observations, { accountId: card.id, date: '2026-01-01', balance: 91 }], [deposit, card])[0].balance, 200);
});

test('ChatGPT snapshots are allowlisted, period-bounded, and match their disclosure options', async () => {
  const state = fresh();
  state.observations.push({ accountId: deposit.id, date: '2025-12-19', balance: 1054.22 });
  state.observations.push({ accountId: card.id, date: '2026-01-19', balance: 183.47 });
  state.observations.push({ accountId: card.id, date: '2026-02-19', balance: 934.99 });
  applyImport(state, [await statement([purchase, payment, refund, '2026-02-01,Fictional out of range expense,-1000.00,Sale,Shopping,outside'])], 'private-import-id', importedAt);
  const range = { startDate: '2026-01-01', endDate: '2026-01-31' };
  const summary = financialSnapshot(state, range);
  assert.equal(summary.anonymous_accounts, undefined);
  assert.equal(summary.monthly.length, 1);
  assert.equal(summary.monthly[0].balances.find(row => row.type === 'checking').oldest_balance_month, '2025-12');
  assert.equal(summary.monthly[0].balances.find(row => row.type === 'credit').total_balance, 180);
  assert.equal(summary.selected_period_card_spending.net_spending, 20);
  assert.equal(summary.selected_period_card_spending.recorded_transactions, 3);
  const detailed = financialSnapshot(state, range, {
    details: true, exact: true, context: { monthly_take_home_income: 1500.25, unknown_field: 'Secret free text' }
  });
  assert.deepEqual(detailed.planning_inputs, { monthly_take_home_income: 1500.25 });
  assert.equal(detailed.anonymous_accounts[1].balance, 183.47);
  assert.equal(detailed.anonymous_accounts[1].apr_percent, 26.99);
  assert.equal(detailed.anonymous_accounts[1].minimum_payment, 73.25);
  assert.equal(detailed.selected_period_card_spending.net_spending, 15.95);
  for (const output of [summary, detailed]) {
    const bytes = JSON.stringify(output);
    for (const hidden of [deposit.id, deposit.name, card.id, card.name, 'Fictional', 'secret-reference-id', 'private-import-id',
      '2026-01-12', '2026-01-19', '934.99', 'Secret free text']) assert.equal(bytes.includes(hidden), false, hidden);
  }
});
