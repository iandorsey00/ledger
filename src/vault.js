import { accountTypes, validDate } from './domain.js';
import { spendingCategories, validCardKind } from './cards.js';
import { depositSpendingType } from './deposit-spending.js';
import { normalizeCategoryText } from './card-categories.js';
import { canAssignCategory, categoryGroupFields, categoryRuleKey } from './card-category-groups.js';

const format = 'ledger-vault';
const version = 1;
const iterations = 600_000;
export const maxBackupSize = 64 * 1024 * 1024;
const utf8 = new TextEncoder();
const metadata = utf8.encode(JSON.stringify([format, version, 'PBKDF2-SHA256', iterations, 'AES-256-GCM']));

function encode(bytes) {
  const chunks = [];
  for (let start = 0; start < bytes.length; start += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 8192)));
  }
  return btoa(chunks.join(''));
}

function decode(value, size) {
  if (typeof value !== 'string' || value.length > maxBackupSize) throw new Error('Invalid backup');
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  if (size !== undefined && bytes.length !== size) throw new Error('Invalid backup');
  return bytes;
}

export async function createVaultKey(passphrase, salt = encode(crypto.getRandomValues(new Uint8Array(16)))) {
  if (typeof passphrase !== 'string' || !passphrase.length || passphrase.length > 1024) throw new Error('Invalid passphrase');
  const material = await crypto.subtle.importKey('raw', utf8.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: decode(salt, 16), iterations },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
  return { key, salt };
}

export async function sealVault(state, { key, salt }) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = utf8.encode(JSON.stringify(state));
  if (plaintext.length > Math.floor(maxBackupSize * 0.7)) throw new Error('Vault size limit reached');
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: metadata }, key, plaintext);
  return { format, version, salt, nonce: encode(nonce), ciphertext: encode(new Uint8Array(encrypted)) };
}

export async function openVault(envelope, passphrase) {
  if (envelope?.format !== format || envelope.version !== version) throw new Error('Unsupported backup');
  if (typeof envelope.salt !== 'string') throw new Error('Invalid backup salt');
  const nonce = decode(envelope.nonce, 12);
  const ciphertext = decode(envelope.ciphertext);
  const session = await createVaultKey(passphrase, envelope.salt);
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: metadata }, session.key, ciphertext);
  return { session, state: validateVault(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))) };
}

export function validateVault(data) {
  if (![1, 2].includes(data?.version) || !['accounts', 'observations', 'imports', 'mappings'].every(key => Array.isArray(data[key]))
    || (data.version === 2 && !Array.isArray(data.transactions))) throw new Error('Invalid Ledger data');
  if (data.version === 1) data = { ...data, version: 2, transactions: [] };
  const ids = new Set();
  const creditIds = new Set();
  const observationKeys = new Set();
  const validateObservation = item => ids.has(item?.accountId) && validDate(item.date) && Number.isFinite(item.balance)
    && Math.abs(item.balance) <= 10_000_000_000_000 && Math.round(item.balance * 100) / 100 === item.balance;
  for (const account of data.accounts) {
    if (typeof account?.id !== 'string' || !account.id || ids.has(account.id) || ['all', 'total', 'cash', 'cards', 'spending'].includes(account.id)
      || typeof account.name !== 'string' || !account.name.trim() || !accountTypes.includes(account.type)
      || account.currency !== 'USD' || (account.maturityDate !== undefined && !validDate(account.maturityDate))) throw new Error('Invalid account');
    ids.add(account.id);
    if (account.type === 'credit') creditIds.add(account.id);
    if ((account.creditLimit !== undefined && (!Number.isFinite(account.creditLimit) || account.creditLimit <= 0 || account.creditLimit > 10_000_000_000_000))
      || (account.minimumPayment !== undefined && (!Number.isFinite(account.minimumPayment) || account.minimumPayment < 0 || account.minimumPayment > 10_000_000_000_000))
      || (account.apr !== undefined && (!Number.isFinite(account.apr) || account.apr < 0 || account.apr > 1000))) throw new Error('Invalid card terms');
  }
  if (data.categoryRules !== undefined && !Array.isArray(data.categoryRules)) throw new Error('Invalid category rules');
  const ruleKeys = new Set();
  for (const rule of data.categoryRules ?? []) {
    if (!ids.has(rule?.accountId) || !categoryGroupFields.includes(rule.field) || !canAssignCategory(rule.category)
      || typeof rule.name !== 'string' || rule.name.length > 2_000 || typeof rule.value !== 'string'
      || !rule.value || normalizeCategoryText(rule.name) !== rule.value) throw new Error('Invalid category rule');
    const key = categoryRuleKey(rule);
    if (ruleKeys.has(key)) throw new Error('Duplicate category rule');
    ruleKeys.add(key);
  }
  for (const item of data.observations) {
    if (!validateObservation(item)) throw new Error('Invalid balance');
    const key = JSON.stringify([item.accountId, item.date]);
    if (observationKeys.has(key)) throw new Error('Duplicate balance');
    observationKeys.add(key);
  }
  const depositSources = new Map();
  for (const entry of data.imports) {
    if (typeof entry?.id !== 'string' || !Number.isFinite(Date.parse(entry.date)) || !Array.isArray(entry.files) || !Array.isArray(entry.changes)) throw new Error('Invalid import history');
    for (const file of entry.files) {
      if (!ids.has(file?.accountId) || !/^[a-f0-9]{64}$/.test(file.hash) || !validDate(file.start) || !validDate(file.end) || file.start > file.end) throw new Error('Invalid import source');
      if (file.kind !== undefined) {
        if (file.kind !== depositSpendingType || creditIds.has(file.accountId)) throw new Error('Invalid spending import source');
        if (!depositSources.has(entry.id)) depositSources.set(entry.id, new Set());
        depositSources.get(entry.id).add(file.accountId);
      }
    }
    for (const change of entry.changes) {
      if (!validateObservation(change?.after) || (change.before !== null && (!validateObservation(change.before)
        || change.before.accountId !== change.after.accountId || change.before.date !== change.after.date))) throw new Error('Invalid import change');
    }
  }
  for (const mapping of data.mappings) {
    if (typeof mapping?.signature !== 'string' || typeof mapping.date !== 'string' || typeof mapping.balance !== 'string'
      || (mapping.identity !== null && (typeof mapping.identity !== 'string' || !ids.has(mapping.accountId)))) throw new Error('Invalid mapping');
  }
  const transactionIds = new Map();
  const sourceIds = new Set();
  const imports = new Map(data.imports.map((entry, index) => [entry.id, index]));
  for (const row of data.transactions) {
    const validAccount = creditIds.has(row?.accountId) || (depositSources.get(row?.importId)?.has(row?.accountId) && ['purchase', 'refund'].includes(row.kind));
    if (!validAccount || typeof row.id !== 'string' || !row.id || transactionIds.has(row.id)
      || !imports.has(row.importId) || !validDate(row.date) || !Number.isSafeInteger(row.amount) || Math.abs(row.amount) > 1_000_000_000_000_000
      || typeof row.description !== 'string' || row.description.length > 2_000 || !validCardKind(row.kind, row.amount)
      || !spendingCategories.includes(row.category) || (row.edited !== undefined && typeof row.edited !== 'boolean')) throw new Error('Invalid card transaction');
    if ([row.sourceType, row.sourceCategory].some(value => value !== undefined && (typeof value !== 'string' || value.length > 256))) {
      throw new Error('Invalid card classification source');
    }
    if (row.sourceId !== undefined) {
      const key = JSON.stringify([row.accountId, row.sourceId]);
      if (typeof row.sourceId !== 'string' || !row.sourceId || row.sourceId.length > 256 || sourceIds.has(key)) throw new Error('Invalid card reference');
      sourceIds.add(key);
    }
    transactionIds.set(row.id, row);
  }
  const linked = new Set();
  for (const [index, entry] of data.imports.entries()) {
    if (entry.identified === undefined) continue;
    if (!Array.isArray(entry.identified)) throw new Error('Invalid card import references');
    for (const item of entry.identified) {
      const row = transactionIds.get(item?.id);
      if (!row || row.accountId !== item.accountId || !row.sourceId || row.sourceId !== item.sourceId
        || imports.get(row.importId) >= index || linked.has(item.id)) throw new Error('Invalid card import reference');
      linked.add(item.id);
    }
  }
  return data;
}
