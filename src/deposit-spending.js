import { normalizeCategoryText } from './card-categories.js';
import { previewCardTransactions, transactionFields } from './cards.js';

export const depositSpendingType = 'depositSpending';
export const depositSpendingKey = row => row.sourceId ? JSON.stringify(['id', row.sourceId]) : transactionFields(row);

function excluded(row) {
  const type = normalizeCategoryText(row.sourceType);
  const description = normalizeCategoryText(row.description);
  const category = normalizeCategoryText(row.sourceCategory);
  if (!row.amount || !description) return true;
  if (/\b(?:transfer|xfer|payroll|interest|atm|cash withdrawal|cash advance|deposit|zelle|ach reversal|loan pmt|credit card)\b/.test(type)) return true;
  if (/^(?:payments?|transfers?|credit card payments?|income|payroll|cash withdrawals?)$/.test(category)) return true;
  if (/\b(?:credit card|credit crd|cardmember serv(?:ice|ices)?|payroll|direct deposit|mobile deposit|atm withdrawal|cash withdrawal|cash advance|zelle|interest paid|loan payment)\b/.test(description)) return true;
  if (/\b(?:transfer|xfer)\b/.test(description)) return true;
  const explicitTargetDebit = /\btarget debit (?:card|crd)\b/.test(description);
  const knownIssuer = /\b(?:amex|american express|capital one|citi card|chase card|discover|target red ?card|synchrony|visa|mastercard)\b/.test(description);
  const hasPaymentCode = /\b(?:payment|epayment|pmt|pymt|autopay|autopmt|directpay|bill pay)\b/.test(`${type} ${description}`);
  const genericPayoff = /^(?:(?:online|internet|web|mobile|automatic|ach|cc) )?payment(?: (?:received|thank you|processed|[x\d]+))?$/.test(description);
  return !explicitTargetDebit && (genericPayoff || (knownIssuer && hasPaymentCode));
}

export function previewDepositSpending(file) {
  if (!file.parsed.headers.includes(file.description)) return { issue: 'depositSpendingDescriptionNeeded' };
  const preview = previewCardTransactions({ ...file, balance: '' });
  if (preview.issue) return preview;
  const candidates = [];
  for (const row of preview.transactions) {
    if (excluded(row)) continue;
    const kind = row.amount > 0 ? 'purchase' : 'refund';
    const category = row.category === 'uncategorized' && /\btarget debit (?:card|crd)\b/.test(normalizeCategoryText(row.description))
      ? 'shopping' : row.category;
    candidates.push({ ...row, kind, category });
  }
  const transactions = candidates.filter(row => file.selectedSpending?.has(depositSpendingKey(row)));
  return {
    ...preview, candidates, excluded: preview.transactions.length - candidates.length, transactions,
    issue: transactions.length ? undefined : 'depositSpendingSelectionNeeded'
  };
}
