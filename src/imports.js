import { analyzeDailyBalanceCsv, inferDateFormat, parseCsv } from './csv.js';

const aliases = {
  date: ['posting date', 'posted date', 'date posted', 'date', 'transaction date', 'effective date', '日期', '交易日期', '入账日期'],
  balance: ['running balance', 'closing balance', 'ending balance', 'balance', 'account balance', '余额', '账户余额'],
  identity: ['account id', 'account number', 'account no', '账号', '账户号码'],
  institution: ['institution', 'financial institution', 'bank', '银行'],
  currency: ['currency', 'currency code', '币种']
};
const normalizedHeader = value => value.normalize('NFKC').toLowerCase().trim().replace(/[_.-]+/g, ' ').replace(/\s+/g, ' ');
const keyOf = item => JSON.stringify([item.accountId, item.date]);

export class StatementReadError extends Error {}

function matchingHeaders(headers, field) {
  return headers.filter(header => aliases[field].includes(normalizedHeader(header)));
}

function uniformColumn(parsed, field) {
  const matches = matchingHeaders(parsed.headers, field);
  if (!matches.length) return null;
  if (matches.length !== 1) throw new StatementReadError('statementMetadataColumns');
  const column = parsed.headers.indexOf(matches[0]);
  const value = parsed.rows[0][column];
  if (!value || parsed.rows.some(row => row[column] !== value)) throw new StatementReadError('statementMetadataValues');
  return value;
}

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
}

export async function readStatement(bytes, mappings) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new StatementReadError('statementEncoding');
  }
  const candidates = [',', '\t'].flatMap(delimiter => {
    try { return [[delimiter, parseCsv(text, delimiter)]]; } catch { return []; }
  });
  if (!candidates.length) throw new StatementReadError('statementStructure');
  if (candidates.length > 1) throw new StatementReadError('statementDelimiter');
  const [delimiter, parsed] = candidates[0];
  const institution = uniformColumn(parsed, 'institution');
  const identifier = uniformColumn(parsed, 'identity');
  const currency = uniformColumn(parsed, 'currency');
  if (currency && currency.toUpperCase() !== 'USD') throw new StatementReadError('unsupportedCurrency');
  // Masked or abbreviated identifiers can be shared by distinct accounts.
  const stableIdentifier = identifier && /^[a-z0-9][a-z0-9-]{5,}$/i.test(identifier) && !/x{3,}/i.test(identifier);
  const identity = stableIdentifier && institution
    ? await digest(new TextEncoder().encode(JSON.stringify([institution.toLowerCase(), identifier])))
    : null;
  const signature = JSON.stringify([delimiter, parsed.headers]);
  const remembered = mappings.find(mapping => mapping.signature === signature && identity && mapping.identity === identity)
    || mappings.find(mapping => mapping.signature === signature && mapping.identity === null);
  const only = field => {
    const matches = matchingHeaders(parsed.headers, field);
    return matches.length === 1 ? matches[0] : '';
  };
  return {
    parsed, signature, identity, hash: await digest(bytes),
    date: remembered?.date ?? only('date'),
    balance: remembered?.balance ?? only('balance'),
    accountId: identity && remembered?.identity === identity ? remembered.accountId : '',
    order: '', dateFormat: remembered?.dateFormat ?? '', remember: false, replace: false
  };
}

export function previewStatement(file) {
  try {
    if (!file.date || !file.balance) return { issue: 'mappingNeeded' };
    const inferred = inferDateFormat(file.parsed, file);
    if (inferred === 'invalid') return { issue: 'invalidRows' };
    if (!inferred && !file.dateFormat) return { issue: 'dateFormatNeeded' };
    const result = analyzeDailyBalanceCsv(file.parsed, file, file.order, inferred || file.dateFormat);
    if (!result.resolved) return { ...result, issue: 'orderNeeded' };
    return result;
  } catch {
    return { issue: 'invalidRows' };
  }
}

export function applyImport(state, files, id, date) {
  const current = new Map(state.observations.map(item => [keyOf(item), item]));
  const claimed = new Map();
  const changes = [];
  const sources = [];
  const mappings = new Map(state.mappings.map(mapping => [JSON.stringify([mapping.signature, mapping.identity]), mapping]));
  const hashes = new Set(state.imports.flatMap(entry => entry.files.map(file => file.hash)));
  let duplicates = 0;
  for (const file of files) {
    if (hashes.has(file.hash)) { duplicates += 1; continue; }
    if (!state.accounts.some(account => account.id === file.accountId)) throw new Error('accountNeeded');
    const preview = previewStatement(file);
    if (preview.issue) throw new Error(preview.issue);
    const { observations } = preview;
    const source = { hash: file.hash, accountId: file.accountId, start: observations[0].date, end: observations.at(-1).date };
    for (const row of observations) {
      const next = { ...row, accountId: file.accountId, importId: id };
      const key = keyOf(next);
      const before = current.get(key) ?? null;
      if (claimed.has(key) && claimed.get(key) !== row.balance) throw new Error('batchConflict');
      claimed.set(key, row.balance);
      if (before?.balance === row.balance) continue;
      if (before && !file.replace) throw new Error('balanceConflict');
      changes.push({ before, after: next });
      current.set(key, next);
    }
    hashes.add(file.hash);
    sources.push(source);
    if (file.remember) {
      const { signature, identity, accountId, balance } = file;
      mappings.set(JSON.stringify([signature, identity]), { signature, identity, accountId: identity ? accountId : null, date: file.date, balance, dateFormat: file.dateFormat });
    }
  }
  if (sources.length) {
    state.observations = [...current.values()];
    state.mappings = [...mappings.values()];
    state.imports.push({ id, date, files: sources, changes });
  }
  return { imported: sources.length, duplicates };
}

export function undoLastImport(state) {
  const entry = state.imports.at(-1);
  if (!entry) return false;
  const current = new Map(state.observations.map(item => [keyOf(item), item]));
  for (const { before, after } of entry.changes) {
    const key = keyOf(after);
    const live = current.get(key);
    if (live?.importId !== entry.id || live.balance !== after.balance) throw new Error('undoConflict');
    current.delete(key);
    if (before) current.set(key, before);
  }
  state.observations = [...current.values()];
  state.imports.pop();
  return true;
}
