import test from 'node:test';
import assert from 'node:assert/strict';
import { financialSnapshot } from '../src/adviser.js';
import { assignCardCategories, classifyCardTransaction, recheckCardTransaction } from '../src/card-categories.js';
import { buildCategoryLookup, cardCategoryGroups, categorizeCardGroup, saveCategoryRule } from '../src/card-category-groups.js';
import { summarizeCardSpending } from '../src/cards.js';
import { combineDepositObservations } from '../src/domain.js';
import { applyImport, previewImportFile, readStatement, suggestCategoryRecovery, undoLastImport } from '../src/imports.js';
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

test('bulk category edits only change selected spending and preserve manual edits during recheck', () => {
  const rows = [
    { id: 'gym', kind: 'purchase', category: 'uncategorized', amount: 2499, description: 'Gym' },
    { id: 'refund', kind: 'refund', category: 'otherSpending', amount: -200, description: 'Gym refund' },
    { id: 'pay', kind: 'payment', category: 'uncategorized', amount: -70000, description: 'Payment' },
    { id: 'outside', kind: 'purchase', category: 'uncategorized', amount: 500, description: 'Outside selection' }
  ];
  const ids = new Set(['gym', 'refund', 'pay']);
  assert.equal(assignCardCategories(rows, ids, 'health'), 2);
  assert.deepEqual(rows.map(row => row.category), ['health', 'health', 'uncategorized', 'uncategorized']);
  assert.deepEqual(rows.map(row => row.amount), [2499, -200, -70000, 500]);
  assert.equal(rows[1].kind, 'refund');
  assert.equal(rows[2].edited, undefined);
  assert.equal(recheckCardTransaction(rows[0]), rows[0]);
  assert.equal(assignCardCategories(rows, ids, 'health'), 0);
});

test('merchant grouping ignores a phone and changing processor reference at the end of a description', () => {
  const descriptions = ['Example Fitness 202-555-0101 XX00000123', 'EXAMPLE FITNESS 202-555-0101 XX00000456', 'Another fitness 202-555-0101 XX00000789'];
  const rows = descriptions.map((description, index) => ({ id: String(index), description, accountId: card.id, kind: 'purchase', category: 'uncategorized', amount: 500 }));
  const groups = cardCategoryGroups(rows, 'merchant');
  assert.deepEqual(groups.map(group => [group.name, group.ids.length]), [['Example Fitness', 2], ['Another fitness', 1]]);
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
    transactionCount: 4, reviewCount: 0, charges: 38.1, refunds: 3.1, payments: 100, statementCredits: 0, netSpending: 35,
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

test('a card export with category and no transaction type imports using its posting date', async () => {
  const csv = [
    'Trans. Date,Post Date,Description,Amount,Category',
    '06/14/2026,06/15/2026,Demo supermarket,19.25,Supermarkets',
    '06/16/2026,06/17/2026,INTERNET PAYMENT - THANK YOU,-20.00,Payments and Credits'
  ].join('\n');
  const file = { ...await readStatement(encode(csv), []), accountId: card.id, sign: 'positive' };
  assert.equal(file.date, 'Post Date');
  assert.equal(file.category, 'Category');
  assert.equal(file.transactionType, '');
  assert.equal(previewImportFile({ ...file, transactionType: 'Category' }, card).issue, 'cardColumnConflict');
  assert.equal(previewImportFile({ ...file, balance: 'Amount' }, card).issue, 'cardColumnConflict');
  const state = fresh();
  applyImport(state, [file], 'statement', importedAt);
  assert.deepEqual(state.transactions.map(({ date, kind, category }) => ({ date, kind, category })), [
    { date: '2026-06-15', kind: 'purchase', category: 'groceries' },
    { date: '2026-06-17', kind: 'payment', category: 'uncategorized' }
  ]);
  assert.equal(summarizeCardSpending(state.transactions).netSpending, 19.25);
  assert.equal((await readStatement(encode('Trans. Date,Amount\n06/14/2026,19.25'), [])).date, 'Trans. Date');
});

test('card classification distinguishes refunds, payments, credits, and unfamiliar debits', () => {
  const cases = [
    ['Marketplace order', 'Merchandise', 1425, 'purchase', 'shopping'],
    ['Trader Joe’s #422', '', 2109, 'purchase', 'groceries'],
    ['Uber Eats order', '', 876, 'purchase', 'dining'],
    ['Cash advance fee', '', 300, 'cardFee', 'fees'],
    ['DIRECTPAY FULL BALANCE', 'Payments and Credits', -10000, 'payment', 'uncategorized'],
    ['CASHBACK BONUS REDEMPTION', 'Payments and Credits', -3700, 'statementCredit', 'uncategorized'],
    ['Merchant refund', 'Merchandise', -1500, 'refund', 'shopping'],
    ['Unknown credit', 'Payments and Credits', -1499, 'needsReview', 'uncategorized'],
    ['Generic positive adjustment', '', 1499, 'needsReview', 'uncategorized']
  ];
  for (const [description, sourceCategory, amount, kind, category] of cases) {
    const sourceType = description === 'Generic positive adjustment' ? 'Adjustment' : undefined;
    assert.deepEqual(classifyCardTransaction({ description, sourceCategory, sourceType, amount }), { kind, category }, description);
  }
  const old = { kind: 'needsReview', category: 'uncategorized', amount: -1200, description: 'INTERNET PAYMENT - THANK YOU' };
  assert.equal(recheckCardTransaction(old).kind, 'payment');
  const edited = { ...old, edited: true };
  assert.equal(recheckCardTransaction(edited), edited);
});

test('refreshing an already imported statement recovers category labels without creating rows', async () => {
  const state = fresh();
  const csv = [
    'Post Date,Description,Amount,Category',
    '06/15/2026,Fictional merchant,19.25,Supermarkets',
    '06/17/2026,Fictional edited merchant,15.00,Merchandise',
    '06/18/2026,CASHBACK BONUS REDEMPTION,-3.15,Payments and Credits'
  ].join('\n');
  const file = { ...await readStatement(encode(csv), []), accountId: card.id, sign: 'positive' };
  applyImport(state, [file], 'old', importedAt);
  for (const row of state.transactions) delete row.sourceCategory;
  state.transactions[0].category = 'uncategorized';
  state.transactions[1].category = 'charity';
  state.transactions[1].edited = true;
  state.transactions[2].kind = 'needsReview';
  const refresh = { ...file, refreshCategories: true };
  const result = applyImport(state, [refresh], 'refresh', importedAt);
  assert.equal(result.refreshed, 2);
  assert.equal(result.imported, 0);
  assert.equal(state.transactions.length, 3);
  assert.equal(state.transactions[0].category, 'groceries');
  assert.equal(state.transactions[1].category, 'charity');
  assert.equal(state.transactions[2].kind, 'statementCredit');
  assert.equal(summarizeCardSpending(state.transactions).statementCredits, 3.15);
  assert.equal(state.imports.length, 1);
  assert.equal(applyImport(state, [refresh], 'again', importedAt).refreshed, undefined);
  assert.doesNotThrow(() => validateVault(state));
  assert.equal(JSON.stringify(financialSnapshot(state, { startDate: '2026-06-01', endDate: '2026-06-30' })).includes('Payments and Credits'), false);
});

test('issuer category recovery matches the original date and sign and keeps ambiguous adjustments in review', async () => {
  const labels = new Map([
    ['Health & Wellness', 'health'], ['Groceries', 'groceries'], ['Food & Drink', 'dining'], ['Gas', 'transport'],
    ['Automotive', 'transport'], ['Bills & Utilities', 'utilities'], ['Shopping', 'shopping'],
    ['Entertainment', 'entertainment'], ['Travel', 'travel'], ['Professional Services', 'professionalServices'],
    ['Education', 'education'], ['Home', 'housing'], ['Personal', 'personal']
  ]);
  const csv = ['Trans. Date,Post Date,Description,Amount,Category', ...[...labels.keys(), 'Fees & Adjustments']
    .map((label, index) => `06/14/2026,06/15/2026,Example ${index},-${index + 10}.00,${label}`)].join('\n');
  const file = { ...await readStatement(encode(csv), []), accountId: card.id };
  const state = fresh();
  applyImport(state, [{ ...file, date: 'Trans. Date', sign: 'negative', category: '' }], 'original', importedAt);
  const suggested = suggestCategoryRecovery(file, state.transactions);
  assert.deepEqual(suggested, { date: 'Trans. Date', sign: 'negative' });
  const result = applyImport(state, [{ ...file, ...suggested, refreshCategories: true }], 'recovery', importedAt);
  assert.equal(result.refreshed, state.transactions.length);
  assert.deepEqual(state.transactions.slice(0, -1).map(row => row.category), [...labels.values()]);
  assert.equal(state.transactions.at(-1).kind, 'needsReview');
});

test('group edits are scoped to the reviewed rows and remembered choices stay on their card', async () => {
  const state = fresh();
  const rows = [
    '2026-01-12,SQ * Fictional seller #101,-19.00,Sale,,same-merchant-1',
    '2026-01-13,Fictional seller STORE #202,-21.00,Sale,,same-merchant-2',
    '2026-01-14,Fictional seller #300,-30.00,Sale,,not-in-range',
    '2026-01-14,Fictional seller #401,-1.00,Fee,,not-a-purchase'
  ];
  applyImport(state, [await statement(rows)], 'first', importedAt);
  const groups = cardCategoryGroups(state.transactions.filter(row => row.date < '2026-01-14'), 'merchant');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].name, 'Fictional seller');
  assert.equal(groups[0].net, 40);
  assert.equal(categorizeCardGroup(state, groups[0], 'personal', true), 2);
  assert.deepEqual(state.transactions.map(row => row.category), ['personal', 'personal', 'uncategorized', 'fees']);
  assert.equal(state.transactions[0].edited, true);
  assert.doesNotThrow(() => validateVault(state));

  applyImport(state, [await statement(['2026-01-16,Fictional seller #402,-13.00,Sale,Shopping,new-row'])], 'later', importedAt);
  assert.equal(state.transactions.at(-1).category, 'personal');
  assert.equal(buildCategoryLookup(state.categoryRules)({ ...state.transactions.at(-1), accountId: 'different-card' }), undefined);
  assert.equal(buildCategoryLookup(state.categoryRules)({ ...state.transactions.at(-1), kind: 'payment' }), undefined);
  assert.equal(JSON.stringify(financialSnapshot(state, { startDate: '2026-01-01', endDate: '2026-01-31' }, { details: true })).includes('Fictional seller'), false);
  saveCategoryRule(state, groups[0], '');
  assert.equal(state.categoryRules.length, 0);
  assert.equal(state.transactions.at(-1).category, 'personal');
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
