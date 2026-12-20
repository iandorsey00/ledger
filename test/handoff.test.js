import test from 'node:test';
import assert from 'node:assert/strict';
import { applyImport, previewStatement, readStatement, StatementReadError, undoLastImport } from '../src/imports.js';
import { createVaultKey, openVault, sealVault } from '../src/vault.js';
import { balanceDifference, combineDepositObservations } from '../src/domain.js';
import { drawReport } from '../src/export.js';

const encode = text => new TextEncoder().encode(text);
const accounts = [
  { id: 'checking', name: 'Fictional Checking', type: 'checking', currency: 'USD' },
  { id: 'savings', name: 'Fictional Savings', type: 'savings', currency: 'USD' }
];
const makeState = () => ({ version: 2, accounts: structuredClone(accounts), observations: [], imports: [], mappings: [], transactions: [] });
const importedAt = '2026-04-01T00:00:00.000Z';

test('summary PNG includes the generation timestamp, selected period, and generic account type', () => {
  const printed = [];
  const context = new Proxy({
    fillText: value => printed.push(value),
    measureText: () => ({ width: 40 })
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const observation = { date: '2026-01-01', balance: 50 };
  drawReport({ getContext: () => context }, {
    viewKey: 'cd', viewName: 'Fictional private nickname',
    generatedAt: '2026-02-12 08:34 UTC', requestedStart: '2026-01-01', requestedEnd: '2026-01-31', periodKey: 'custom',
    beginning: observation, ending: observation, change: 0, percentageChange: 0, observations: [observation]
  }, 'bi');
  assert.ok(printed.includes('Generated / 生成时间 · 2026-02-12 08:34 UTC'));
  assert.match(printed.find(line => line.startsWith('Reporting Period')), /2026-01-01 – 2026-01-31/);
  assert.match(printed.join('\n'), /Certificate of deposit/);
  assert.doesNotMatch(printed.join('\n'), /private nickname/);
});

test('mixed CSV and TSV batch previews multiline fields and imports two accounts once', async () => {
  const checking = await readStatement(encode('Date,Running Balance,Description\r\n2026-01-01,0.10,"Fictional\r\nmerchant"\r\n2026-01-02,0.20,Deposit'), []);
  const savings = await readStatement(encode('Posted Date\tBalance\r2026-01-01\t5.01\r2026-01-02\t5.30'), []);
  assert.equal(checking.accountId, '');
  assert.equal(checking.parsed.rows[0][2], 'Fictional\r\nmerchant');
  Object.assign(checking, { accountId: 'checking' });
  Object.assign(savings, { accountId: 'savings' });
  const state = makeState();
  assert.deepEqual(applyImport(state, [checking, savings, checking], 'first', importedAt), { imported: 2, duplicates: 1 });
  assert.equal(state.observations.length, 4);
  assert.deepEqual(applyImport(state, [checking, savings], 'retry', importedAt), { imported: 0, duplicates: 2 });
  assert.equal(state.imports.length, 1);
  assert.equal(JSON.stringify(state).includes('merchant'), false);
  assert.equal(combineDepositObservations(state.observations, accounts).at(-1).balance, 5.5);
  assert.equal(balanceDifference(0.3, 0.2), 0.1);
});

test('statements with extra empty trailing fields preserve the mapped columns', async () => {
  const csv = [
    'Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #',
    'CREDIT,06/15/2026,"Interest, monthly",0.25,DEPOSIT,300.25,,',
    'CREDIT,06/04/2026,"Demo transfer",100.00,TRANSFER,300.00,,'
  ].join('\r\n');
  const file = await readStatement(encode(csv), []);
  assert.deepEqual(file.parsed.rows[0], ['CREDIT', '06/15/2026', 'Interest, monthly', '0.25', 'DEPOSIT', '300.25', '']);
  assert.equal(file.date, 'Posting Date');
  assert.equal(file.balance, 'Balance');
  assert.deepEqual(previewStatement(file).observations, [
    { date: '2026-06-04', balance: 300 },
    { date: '2026-06-15', balance: 300.25 }
  ]);
  await assert.rejects(readStatement(encode('Date,Balance,Reference\n2026-06-15,300.25'), []), { message: 'statementStructure' });
});

test('remembered columns only select an account for an exact statement identity', async () => {
  const state = makeState();
  const makeFile = (account, date) => encode(`Bank,Account Number,Posted On,Ledger Total\nFictional Bank,${account},${date},50.10`);
  const first = await readStatement(makeFile('DEMO-01', '2026-01-01'), []);
  Object.assign(first, { accountId: 'checking', date: 'Posted On', balance: 'Ledger Total', remember: true });
  applyImport(state, [first], 'first', importedAt);
  assert.equal(JSON.stringify(state).includes('Fictional Bank'), false);
  assert.equal(JSON.stringify(state).includes('DEMO-01'), false);
  const same = await readStatement(makeFile('DEMO-01', '2026-01-02'), state.mappings);
  assert.equal(same.accountId, 'checking');
  assert.equal(same.balance, 'Ledger Total');
  const different = await readStatement(makeFile('DEMO-02', '2026-01-02'), state.mappings);
  assert.equal(different.accountId, '');
  assert.equal(different.balance, '');
  const masked = await readStatement(makeFile('XXXX-01', '2026-01-02'), state.mappings);
  assert.equal(masked.identity, null);
});

test('ambiguous dates need confirmation and unsupported currencies are rejected', async () => {
  const file = await readStatement(encode('Date,Balance\n03/04/2026,9.25'), []);
  assert.equal(previewStatement(file).issue, 'dateFormatNeeded');
  file.dateFormat = 'day';
  assert.equal(previewStatement(file).observations[0].date, '2026-04-03');
  await assert.rejects(readStatement(encode('Date,Balance,Currency\n2026-01-01,9.25,CAD'), []), { message: 'unsupportedCurrency' });
  const invalid = await readStatement(encode('Date,Balance\n2026-02-30,9.25'), []);
  assert.equal(previewStatement(invalid).issue, 'invalidRows');
});

test('statement read failures identify encoding, table structure, delimiters, and metadata', async () => {
  const cases = [
    [Uint8Array.of(0xff), 'statementEncoding'],
    [encode('Date,Balance\n2026-01-01,9.25,extra'), 'statementStructure'],
    [encode('Date\tBalance,Description\n2026-01-01\t9.25,Deposit'), 'statementDelimiter'],
    [encode('Date,Balance,Bank,Institution\n2026-01-01,9.25,Demo,Demo'), 'statementMetadataColumns'],
    [encode('Date,Balance,Account ID\n2026-01-01,9.25,One\n2026-01-02,10.00,Two'), 'statementMetadataValues']
  ];
  for (const [bytes, message] of cases) {
    await assert.rejects(readStatement(bytes, []), error => error instanceof StatementReadError && error.message === message);
  }
});

test('overlap requires explicit replacement, undo restores earlier balances and protects edits', async () => {
  const state = makeState();
  state.observations.push({ accountId: 'checking', date: '2026-01-01', balance: 100 });
  const newer = await readStatement(encode('Date,Balance\n2026-01-01,101\n2026-01-02,115'), []);
  newer.accountId = 'checking';
  assert.throws(() => applyImport(state, [newer], 'first', importedAt), /balanceConflict/);
  assert.equal(state.observations[0].balance, 100);
  newer.replace = true;
  const disputed = await readStatement(encode('Date,Balance\n2026-01-02,116'), []);
  Object.assign(disputed, { accountId: 'checking', replace: true });
  assert.throws(() => applyImport(structuredClone(state), [newer, disputed], 'first', importedAt), /batchConflict/);
  applyImport(state, [newer], 'first', importedAt);
  const edited = structuredClone(state);
  edited.observations[0].balance = 102;
  delete edited.observations[0].importId;
  assert.throws(() => undoLastImport(edited), /undoConflict/);
  assert.equal(undoLastImport(state), true);
  assert.deepEqual(state.observations, [{ accountId: 'checking', date: '2026-01-01', balance: 100 }]);
});

test('encrypted portable backups round-trip and reject wrong passphrases and altered data', async () => {
  const passphrase = 'Synthetic test passphrase';
  const state = makeState();
  state.observations.push({ accountId: 'checking', date: '2026-01-01', balance: 301.55 });
  const session = await createVaultKey(passphrase);
  assert.equal(session.key.extractable, false);
  const envelope = await sealVault(state, session);
  assert.notEqual((await sealVault(state, session)).nonce, envelope.nonce);
  const serialized = JSON.stringify(envelope);
  assert.equal(serialized.includes('Fictional Checking'), false);
  assert.deepEqual((await openVault(JSON.parse(serialized), passphrase)).state, state);
  await assert.rejects(openVault(envelope, 'Wrong test passphrase'));
  const tampered = { ...envelope, ciphertext: (envelope.ciphertext[0] === 'A' ? 'B' : 'A') + envelope.ciphertext.slice(1) };
  await assert.rejects(openVault(tampered, passphrase));
  await assert.rejects(openVault({ ...envelope, salt: undefined }, passphrase));
  state.observations[0].date = '2026-02-30';
  await assert.rejects(openVault(await sealVault(state, session), passphrase), /Invalid balance/);
});
