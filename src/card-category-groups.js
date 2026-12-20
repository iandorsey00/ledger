import { normalizeCategoryText, spendingCategories } from './card-categories.js';
import { fromCents } from './domain.js';

export const categoryGroupFields = ['merchant', 'sourceCategory'];
export const canAssignCategory = category => category !== 'uncategorized' && spendingCategories.includes(category);
const eligible = row => ['purchase', 'refund'].includes(row.kind);
const unassigned = row => eligible(row) && !row.edited && row.category === 'uncategorized';

function merchantName(description) {
  return description.replace(/^(?:sq|tst|sp|paypal)\s*\*\s*(?=\S)/i, '')
    .replace(/\s+(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\s+[a-z]{2,4}\d{5,}(?:\s+[a-z]{2,3})?\s*$/i, '')
    .replace(/\s+(?:(?:store|location|order|ref(?:erence)?|receipt)\s+#?\d+|#\d+)\s*$/i, '').trim();
}

function groupName(row, field) {
  return field === 'merchant' ? merchantName(row.description) : row.sourceCategory ?? '';
}

export const categoryRuleKey = ({ accountId, field, value }) => JSON.stringify([accountId, field, value]);

export function cardCategoryGroups(rows, field) {
  const groups = new Map();
  for (const row of rows) {
    if (!unassigned(row)) continue;
    const name = groupName(row, field);
    const value = normalizeCategoryText(name);
    if (!value || (field === 'sourceCategory' && ['uncategorized', 'other', 'unknown', 'miscellaneous'].includes(value))) continue;
    const key = categoryRuleKey({ accountId: row.accountId, field, value });
    if (!groups.has(key)) groups.set(key, { accountId: row.accountId, field, value, name, ids: [], net: 0n });
    const group = groups.get(key);
    group.ids.push(row.id);
    group.net += BigInt(row.amount);
  }
  return [...groups.values()]
    .sort((a, b) => Number((b.net < 0n ? -b.net : b.net) - (a.net < 0n ? -a.net : a.net)) || b.ids.length - a.ids.length)
    .map(group => ({ ...group, net: fromCents(group.net) }));
}

export function buildCategoryLookup(rules = []) {
  const byKey = new Map(rules.map(rule => [categoryRuleKey(rule), rule.category]));
  return row => {
    if (!byKey.size || !eligible(row)) return undefined;
    for (const field of categoryGroupFields) {
      const value = normalizeCategoryText(groupName(row, field));
      const category = byKey.get(categoryRuleKey({ accountId: row.accountId, field, value }));
      if (category) return category;
    }
  };
}

export function saveCategoryRule(ledger, group, category) {
  const { accountId, field, value, name } = group;
  const key = categoryRuleKey(group);
  const rules = (ledger.categoryRules ?? []).filter(rule => categoryRuleKey(rule) !== key);
  if (canAssignCategory(category)) rules.push({ accountId, field, value, name, category });
  ledger.categoryRules = rules;
}

export function categorizeCardGroup(ledger, group, category, remember) {
  if (!canAssignCategory(category)) return 0;
  const ids = new Set(group.ids);
  let count = 0;
  for (const row of ledger.transactions) {
    if (!ids.has(row.id) || row.accountId !== group.accountId || !unassigned(row)
      || normalizeCategoryText(groupName(row, group.field)) !== group.value) continue;
    row.category = category;
    row.edited = true;
    count += 1;
  }
  if (count && remember) saveCategoryRule(ledger, group, category);
  return count;
}
