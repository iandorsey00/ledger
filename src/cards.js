import { inferDateFormat, normalizedDate, parseBalance } from './csv.js';
import { cents, fromCents } from './domain.js';
import { classifyCardTransaction, isSpending } from './card-categories.js';

export { spendingCategories } from './card-categories.js';
export const transactionKinds = ['purchase', 'refund', 'payment', 'statementCredit', 'transfer', 'cardFee', 'cardInterest', 'needsReview'];
export const cardColumnFields = ['date', 'amount', 'description', 'category', 'transactionType', 'transactionId', 'balance'];

export function validCardKind(kind, amount) {
  if (!transactionKinds.includes(kind)) return false;
  if (kind === 'refund' || kind === 'payment' || kind === 'statementCredit') return amount < 0;
  if (kind === 'purchase' || kind === 'cardFee' || kind === 'cardInterest') return amount > 0;
  return true;
}

export function previewCardTransactions(file) {
  const { parsed, amount, sign } = file;
  const indices = cardColumnFields.map(field => parsed.headers.indexOf(file[field]));
  const [dateIndex, amountIndex, descriptionIndex, categoryIndex, typeIndex, idIndex] = indices;
  const mapped = indices.filter(index => index >= 0);
  if (dateIndex < 0 || amountIndex < 0) return { issue: 'cardMappingNeeded' };
  if (new Set(mapped).size !== mapped.length) return { issue: 'cardColumnConflict' };
  if (sign !== 'positive' && sign !== 'negative') return { issue: 'cardSignNeeded' };
  const inferred = inferDateFormat(parsed, file, amount);
  if (inferred === 'invalid') return { issue: 'invalidCardRows' };
  if (!inferred && !file.dateFormat) return { issue: 'dateFormatNeeded' };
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
      const sourceType = row[typeIndex]?.slice(0, 256);
      const sourceCategory = row[categoryIndex]?.slice(0, 256);
      const classification = classifyCardTransaction({ sourceType, sourceCategory, description, amount });
      const transaction = { date, amount, description, ...classification, ...(sourceId && { sourceId }),
        ...(sourceType && { sourceType }), ...(sourceCategory && { sourceCategory }) };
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
  const byFields = new Map();
  const anonymous = new Map();
  const fieldKey = row => JSON.stringify([row.accountId, transactionFields(row)]);
  function add(row) {
    const key = fieldKey(row);
    if (row.sourceId) {
      byId.set(JSON.stringify([row.accountId, row.sourceId]), row);
      if (anonymous.get(key)?.id === row.id) anonymous.delete(key);
    } else anonymous.set(key, row);
    const previous = byFields.get(key);
    byFields.set(key, previous === undefined || previous?.id === row.id ? row : null);
  }
  for (const row of transactions) add(row);
  return {
    add,
    match(row) {
      const key = fieldKey(row);
      if (!row.sourceId) return { duplicate: byFields.has(key), existing: byFields.get(key) };
      const existing = byId.get(JSON.stringify([row.accountId, row.sourceId]));
      if (existing && transactionFields(existing) !== transactionFields(row)) throw new Error('cardIdConflict');
      return { duplicate: Boolean(existing), existing, anonymousMatch: existing ? undefined : anonymous.get(key) };
    }
  };
}

export function summarizeCardSpending(rows) {
  const categories = new Map();
  let charges = 0n;
  let refunds = 0n;
  let payments = 0n;
  let credits = 0n;
  let review = 0;
  for (const row of rows) {
    const amount = BigInt(row.amount);
    if (isSpending(row.kind)) {
      if (amount > 0) charges += amount;
      else refunds -= amount;
      categories.set(row.category, (categories.get(row.category) ?? 0n) + amount);
    } else if (row.kind === 'payment') payments -= amount;
    else if (row.kind === 'statementCredit') credits -= amount;
    else if (row.kind === 'needsReview') review += 1;
  }
  return {
    transactionCount: rows.length, reviewCount: review,
    charges: fromCents(charges), refunds: fromCents(refunds), payments: fromCents(payments), statementCredits: fromCents(credits),
    netSpending: fromCents(charges - refunds),
    categories: [...categories].sort(([keyA, a], [keyB, b]) => Number(b - a) || keyA.localeCompare(keyB))
      .map(([category, amount]) => ({ category, amount: fromCents(amount) }))
  };
}
