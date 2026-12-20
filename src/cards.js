import { inferDateFormat, normalizedDate, parseBalance } from './csv.js';
import { cents, fromCents } from './domain.js';

export const spendingCategories = [
  'groceries', 'dining', 'transport', 'housing', 'utilities', 'shopping', 'health',
  'travel', 'entertainment', 'education', 'insurance', 'charity', 'fees', 'interest',
  'otherSpending', 'uncategorized'
];
export const transactionKinds = ['purchase', 'refund', 'payment', 'transfer', 'cardFee', 'cardInterest', 'needsReview'];
const spendingKinds = new Set(['purchase', 'refund', 'cardFee', 'cardInterest']);
const categoryAliases = new Map(Object.entries({
  'food & drink': 'dining', restaurants: 'dining', gas: 'transport', transportation: 'transport',
  'automotive': 'transport', 'bills & utilities': 'utilities', 'health & wellness': 'health',
  medical: 'health', 'home improvement': 'housing', 'gifts & donations': 'charity', 'fees & adjustments': 'fees'
}));

export function validCardKind(kind, amount) {
  if (!transactionKinds.includes(kind)) return false;
  if (kind === 'refund' || kind === 'payment') return amount < 0;
  if (kind === 'purchase' || kind === 'cardFee' || kind === 'cardInterest') return amount > 0;
  return true;
}

function importedKind(type, description, amount) {
  const source = type.toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (/^(payment|autopay|card payment|credit card payment|automatic payment)$/.test(source)
    || /^(?:(?:automatic|online|mobile|web) payment\b|payment\s*-?\s*(?:thank you|received)\b)/i.test(description)) {
    return amount < 0 ? 'payment' : 'needsReview';
  }
  if (/\b(?:transfer|cash advance)\b/.test(source) || /^(?:balance transfer|cash advance)\b/i.test(description)) return 'transfer';
  if (amount > 0 && (/^(?:interest|interest charge)$/.test(source) || /^interest charge\b/i.test(description))) return 'cardInterest';
  if (amount > 0 && (/^(?:fee|card fee)$/.test(source) || /^(?:annual|late|foreign transaction) fee\b/i.test(description))) return 'cardFee';
  if (amount < 0 && /^(?:return|refund|purchase return|merchandise return)$/.test(source)) return 'refund';
  if (source && !/^(?:sale|purchase|debit|charge)$/.test(source)) return 'needsReview';
  return amount > 0 ? 'purchase' : 'needsReview';
}

function importedCategory(value, kind) {
  if (kind === 'cardInterest') return 'interest';
  if (kind === 'cardFee') return 'fees';
  if (!spendingKinds.has(kind)) return 'uncategorized';
  const name = value.toLowerCase();
  return categoryAliases.get(name) ?? spendingCategories.find(category => category.toLowerCase() === name) ?? 'uncategorized';
}

export function previewCardTransactions(file) {
  const { parsed, date, amount, sign } = file;
  if (!date || !amount || date === amount) return { issue: 'cardMappingNeeded' };
  if (sign !== 'positive' && sign !== 'negative') return { issue: 'cardSignNeeded' };
  const inferred = inferDateFormat(parsed, file, amount);
  if (inferred === 'invalid') return { issue: 'invalidCardRows' };
  if (!inferred && !file.dateFormat) return { issue: 'dateFormatNeeded' };
  const column = key => parsed.headers.indexOf(file[key]);
  const [dateIndex, amountIndex, descriptionIndex, categoryIndex, typeIndex, idIndex] =
    ['date', 'amount', 'description', 'category', 'transactionType', 'transactionId'].map(column);
  const mapped = [dateIndex, amountIndex, descriptionIndex, categoryIndex, typeIndex, idIndex].filter(index => index >= 0);
  if (new Set(mapped).size !== mapped.length) return { issue: 'cardMappingNeeded' };
  const transactions = [];
  const seen = new Set();
  const sourceIds = new Map();
  let duplicates = 0;
  try {
    for (const row of parsed.rows) {
      const date = normalizedDate(row[dateIndex], inferred || file.dateFormat);
      const sourceAmount = parseBalance(row[amountIndex]);
      if (sourceAmount === null) throw new Error('Missing amount');
      const amount = Number(cents(sourceAmount)) * (sign === 'negative' ? -1 : 1) || 0;
      const description = row[descriptionIndex] ?? '';
      const sourceId = row[idIndex] || undefined;
      if (description.length > 2_000 || (row[idIndex]?.length ?? 0) > 256) throw new Error('Field too long');
      const kind = importedKind(row[typeIndex] ?? '', description, amount);
      const category = importedCategory(row[categoryIndex] ?? '', kind);
      const transaction = { date, amount, description, kind, category, ...(sourceId && { sourceId }) };
      const fields = transactionFields(transaction);
      if (sourceId && sourceIds.has(sourceId) && sourceIds.get(sourceId) !== fields) return { issue: 'cardIdConflict' };
      if (sourceId) sourceIds.set(sourceId, fields);
      const key = sourceId ? JSON.stringify(['id', sourceId]) : fields;
      if (seen.has(key)) { duplicates += 1; continue; }
      seen.add(key);
      transactions.push(transaction);
    }
  } catch {
    return { issue: 'invalidCardRows' };
  }
  return { transactions, duplicates, observations: [] };
}

export const transactionFields = row => JSON.stringify([row.date, row.amount, row.description]);

export function indexCardTransactions(transactions) {
  const byId = new Map();
  const byFields = new Set();
  const anonymous = new Map();
  const fieldKey = row => JSON.stringify([row.accountId, transactionFields(row)]);
  function add(row) {
    const key = fieldKey(row);
    if (row.sourceId) {
      byId.set(JSON.stringify([row.accountId, row.sourceId]), row);
      if (anonymous.get(key)?.id === row.id) anonymous.delete(key);
    } else anonymous.set(key, row);
    byFields.add(key);
  }
  for (const row of transactions) add(row);
  return {
    add,
    match(row) {
      const key = fieldKey(row);
      if (!row.sourceId) return { duplicate: byFields.has(key) };
      const existing = byId.get(JSON.stringify([row.accountId, row.sourceId]));
      if (existing && transactionFields(existing) !== transactionFields(row)) throw new Error('cardIdConflict');
      return { duplicate: Boolean(existing), anonymousMatch: existing ? undefined : anonymous.get(key) };
    }
  };
}

export function summarizeCardSpending(rows) {
  const categories = new Map();
  let charges = 0n;
  let refunds = 0n;
  let payments = 0n;
  let review = 0;
  for (const row of rows) {
    const amount = BigInt(row.amount);
    if (spendingKinds.has(row.kind)) {
      if (amount > 0) charges += amount;
      else refunds -= amount;
      categories.set(row.category, (categories.get(row.category) ?? 0n) + amount);
    } else if (row.kind === 'payment') payments -= amount;
    else if (row.kind === 'needsReview') review += 1;
  }
  return {
    transactionCount: rows.length, reviewCount: review,
    charges: fromCents(charges), refunds: fromCents(refunds), payments: fromCents(payments),
    netSpending: fromCents(charges - refunds),
    categories: [...categories].sort(([keyA, a], [keyB, b]) => Number(b - a) || keyA.localeCompare(keyB))
      .map(([category, amount]) => ({ category, amount: fromCents(amount) }))
  };
}
