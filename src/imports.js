import { analyzeDailyBalanceCsv, inferDateFormat, parseCsv } from './csv.js';
import { indexCardTransactions, previewCardTransactions } from './cards.js';
import { recheckCardTransaction } from './card-categories.js';
import { buildCategoryLookup } from './card-category-groups.js';
import { depositSpendingType, previewDepositSpending } from './deposit-spending.js';

const postingDates = ['posting date', 'posted date', 'date posted', 'post date', '入账日期'];
const aliases = {
  date: [...postingDates, 'date', 'transaction date', 'trans date', 'effective date', '日期', '交易日期'],
  balance: ['running balance', 'closing balance', 'ending balance', 'balance', 'account balance', '余额', '账户余额'],
  identity: ['account id', 'account number', 'account no', '账号', '账户号码'],
  institution: ['institution', 'financial institution', 'bank', '银行'],
  currency: ['currency', 'currency code', '币种'],
  amount: ['amount', 'transaction amount', 'posted amount', '金额', '交易金额'],
  description: ['description', 'merchant', 'payee', 'memo', '交易描述', '商户'],
  category: ['category', 'spending category', '类别'],
  transactionType: ['type', 'transaction type', '交易类型'],
  transactionId: ['transaction id', 'transaction identifier', 'reference number', '交易编号']
};
const normalizedHeader = value => value.normalize('NFKC').toLowerCase().trim().replace(/[_.-]+/g, ' ').replace(/\s+/g, ' ');
const keyOf = item => JSON.stringify([item.accountId, item.date]);
export const sourceKey = (accountId, hash) => JSON.stringify([accountId, hash]);
export const balanceAndCardSources = imports => imports.flatMap(entry => entry.files
  .filter(file => file.kind !== depositSpendingType).map(file => sourceKey(file.accountId, file.hash)));
export const isDepositSpending = (file, account) => Boolean(account && account.type !== 'credit' && file.depositMode === 'spending');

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
    if (field === 'date' && matches.length > 1) {
      const posted = matches.filter(header => postingDates.includes(normalizedHeader(header)));
      if (posted.length === 1) return posted[0];
    }
    return matches.length === 1 ? matches[0] : '';
  };
  const rows = new Map(parsed.rows.map(row => [JSON.stringify(row), row]));
  return {
    parsed: { ...parsed, rows: [...rows.values()] }, duplicateRows: parsed.rows.length - rows.size,
    signature, identity, hash: await digest(bytes),
    date: remembered?.date ?? only('date'),
    dateChoices: matchingHeaders(parsed.headers, 'date'),
    balance: remembered?.balance ?? only('balance'),
    accountId: identity && remembered?.identity === identity ? remembered.accountId : '',
    order: '', dateFormat: remembered?.dateFormat ?? '', remember: false, replace: false,
    amount: remembered?.card?.amount ?? only('amount'),
    description: remembered?.card?.description ?? only('description'),
    category: remembered?.card?.category ?? only('category'),
    transactionType: remembered?.card?.transactionType ?? only('transactionType'),
    transactionId: remembered?.card?.transactionId ?? only('transactionId'),
    sign: '', cardMode: 'transactions', depositMode: 'balances'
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

export function previewImportFile(file, account, rememberedCategory) {
  const depositSpending = isDepositSpending(file, account);
  if (!depositSpending && (account?.type !== 'credit' || file.cardMode === 'balances')) return previewStatement(file);
  const card = depositSpending ? previewDepositSpending(file)
    : previewCardTransactions(file.refreshCategories ? { ...file, balance: '' } : file);
  if (card.transactions && rememberedCategory) {
    card.transactions = card.transactions.map(row => {
      const category = rememberedCategory({ ...row, accountId: account.id });
      return category ? { ...row, category } : row;
    });
  }
  if (depositSpending || card.issue || !file.balance || file.refreshCategories) return card;
  const balances = previewStatement(file);
  return { ...card, ...balances };
}

export function matchedCardRows(transactions, accountId, index) {
  const ids = new Set();
  for (const row of transactions) {
    // During recovery, an ID with mismatched dates or amounts cannot support a guess.
    try {
      const { existing, anonymousMatch } = index.match({ ...row, accountId });
      const match = existing ?? anonymousMatch;
      if (match) ids.add(match.id);
    } catch {
      continue;
    }
  }
  return ids.size;
}

export function suggestCategoryRecovery(file, transactions) {
  const existing = transactions.filter(row => row.accountId === file.accountId);
  if (!existing.length) return {};
  const index = indexCardTransactions(existing);
  const dates = [...new Set([file.date, ...(file.dateChoices ?? [])].filter(Boolean))];
  // Sample across long files, then run the normal checks on the full statement.
  const stride = Math.max(1, Math.ceil(file.parsed.rows.length / 100));
  const parsed = { ...file.parsed, rows: file.parsed.rows.filter((_, index) => index % stride === 0) };
  const candidates = [];
  for (const date of dates) {
    const inferred = inferDateFormat(parsed, { ...file, date }, file.amount);
    const formats = inferred ? [''] : ['month', 'day'];
    for (const sign of ['positive', 'negative']) {
      for (const dateFormat of formats) {
        const options = { date, sign, dateFormat };
        const result = previewCardTransactions({ ...file, ...options, parsed, balance: '' });
        const matches = result.transactions ? matchedCardRows(result.transactions, file.accountId, index) : 0;
        if (matches) candidates.push({ options, matches });
      }
    }
  }
  const most = Math.max(0, ...candidates.map(candidate => candidate.matches));
  const best = candidates.filter(candidate => candidate.matches === most);
  if (!best.length) return {};
  return Object.fromEntries(Object.entries(best[0].options).filter(([key, value]) =>
    value && best.every(candidate => candidate.options[key] === value)));
}

export function applyImport(state, files, id, date) {
  const current = new Map(state.observations.map(item => [keyOf(item), item]));
  const claimed = new Map();
  const changes = [];
  const identified = [];
  const sources = [];
  const transactions = new Map((state.transactions ?? []).map(row => [row.id, row]));
  const cardIndex = indexCardTransactions(transactions.values());
  const rememberedCategory = buildCategoryLookup(state.categoryRules);
  const mappings = new Map(state.mappings.map(mapping => [JSON.stringify([mapping.signature, mapping.identity]), mapping]));
  const hashes = new Set(balanceAndCardSources(state.imports));
  const refreshed = new Set();
  let duplicates = 0;
  for (const file of files) {
    const account = state.accounts.find(account => account.id === file.accountId);
    if (!account) throw new Error('accountNeeded');
    const hashKey = sourceKey(file.accountId, file.hash);
    const depositSpending = isDepositSpending(file, account);
    if (!depositSpending && hashes.has(hashKey) && !file.refreshCategories) { duplicates += 1; continue; }
    const preview = previewImportFile(file, account, rememberedCategory);
    if (preview.issue) throw new Error(preview.issue);
    if (!depositSpending && file.refreshCategories && preview.transactions) {
      let changed = false;
      for (const row of preview.transactions) {
        const { existing, anonymousMatch } = cardIndex.match({ ...row, accountId: file.accountId });
        const record = existing ?? anonymousMatch;
        if (!record) continue;
        const next = recheckCardTransaction(record, row, rememberedCategory);
        if (next === record) continue;
        transactions.set(next.id, next);
        cardIndex.add(next);
        refreshed.add(next.id);
        changed = true;
      }
      if (!changed) duplicates += 1;
      continue;
    }
    const { observations } = preview;
    const transactionCount = transactions.size;
    const changeCount = changes.length;
    const identifiedCount = identified.length;
    const dates = new Set(observations.map(row => row.date));
    const rows = preview.transactions ?? [];
    const ordered = [...rows.filter(row => row.sourceId), ...rows.filter(row => !row.sourceId)];
    for (const row of ordered) {
      dates.add(row.date);
      const candidate = { ...row, accountId: file.accountId };
      const { duplicate, anonymousMatch } = cardIndex.match(candidate);
      if (duplicate) continue;
      if (anonymousMatch) {
        const transaction = { ...anonymousMatch, sourceId: row.sourceId };
        transactions.set(transaction.id, transaction);
        cardIndex.add(transaction);
        if (transaction.importId !== id) identified.push({ id: transaction.id, accountId: transaction.accountId, sourceId: row.sourceId });
        continue;
      }
      const transaction = { ...candidate, importId: id, id: `${id}:${transactions.size}` };
      transactions.set(transaction.id, transaction);
      cardIndex.add(transaction);
    }
    const sortedDates = [...dates].sort();
    const source = { hash: file.hash, accountId: file.accountId, start: sortedDates[0], end: sortedDates.at(-1),
      ...(depositSpending && { kind: depositSpendingType }) };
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
    if (!depositSpending) hashes.add(hashKey);
    const remember = !depositSpending && file.remember;
    if (transactions.size === transactionCount && changes.length === changeCount && identified.length === identifiedCount && !remember) {
      duplicates += 1;
      continue;
    }
    sources.push(source);
    if (remember) {
      const { signature, identity, accountId, balance } = file;
      const mapping = { signature, identity, accountId: identity ? accountId : null, date: file.date, balance, dateFormat: file.dateFormat };
      if (preview.transactions) {
        const { amount, description, category, transactionType, transactionId } = file;
        mapping.card = { amount, description, category, transactionType, transactionId };
      }
      mappings.set(JSON.stringify([signature, identity]), mapping);
    }
  }
  if (sources.length) {
    state.observations = [...current.values()];
    state.mappings = [...mappings.values()];
    state.imports.push({ id, date, files: sources, changes, ...(identified.length && { identified }) });
  }
  if (refreshed.size || (sources.length && (state.transactions || transactions.size))) state.transactions = [...transactions.values()];
  return { imported: sources.length, duplicates, ...(refreshed.size && { refreshed: refreshed.size }),
    ...(sources.some(source => source.kind === depositSpendingType) && { depositSpendingImported: true }) };
}

export function undoLastImport(state) {
  const entry = state.imports.at(-1);
  if (!entry) return false;
  const current = new Map(state.observations.map(item => [keyOf(item), item]));
  const depositAccounts = new Set(entry.files.filter(file => file.kind === depositSpendingType).map(file => file.accountId));
  if (state.transactions?.some(row => row.importId === entry.id && row.edited && !depositAccounts.has(row.accountId))) throw new Error('undoConflict');
  for (const { before, after } of entry.changes) {
    const key = keyOf(after);
    const live = current.get(key);
    if (live?.importId !== entry.id || live.balance !== after.balance) throw new Error('undoConflict');
    current.delete(key);
    if (before) current.set(key, before);
  }
  state.observations = [...current.values()];
  if (state.transactions) {
    const identified = new Set(entry.identified?.map(row => row.id));
    state.transactions = state.transactions.filter(row => row.importId !== entry.id).map(row => {
      if (!identified.has(row.id)) return row;
      const restored = { ...row };
      delete restored.sourceId;
      return restored;
    });
  }
  state.imports.pop();
  return true;
}
