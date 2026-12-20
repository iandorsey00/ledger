export const spendingCategories = [
  'groceries', 'dining', 'transport', 'housing', 'utilities', 'shopping', 'health',
  'travel', 'entertainment', 'education', 'insurance', 'charity', 'personal', 'professionalServices', 'fees', 'interest',
  'otherSpending', 'uncategorized'
];
export const isSpending = kind => ['purchase', 'refund', 'cardFee', 'cardInterest'].includes(kind);

export const normalizeCategoryText = value => (value ?? '').normalize('NFKC').toLowerCase().replace(/[’']/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const issuerCategories = new Map(Object.entries({
  groceries: 'groceries', grocery: 'groceries', 'grocery stores': 'groceries', supermarkets: 'groceries',
  'supermarkets and groceries': 'groceries', 'food drink': 'dining', 'food and drink': 'dining', restaurant: 'dining',
  restaurants: 'dining', 'dining and restaurants': 'dining', 'fast food': 'dining', 'eating places': 'dining',
  gas: 'transport', gasoline: 'transport', 'gas stations': 'transport', transportation: 'transport',
  automotive: 'transport', auto: 'transport', parking: 'transport', 'public transportation': 'transport',
  home: 'housing', 'home improvement': 'housing', 'home and garden': 'housing', rent: 'housing',
  'bills utilities': 'utilities', 'bills and utilities': 'utilities', 'phone cable': 'utilities',
  'internet and phone': 'utilities', 'internet services': 'utilities',
  merchandise: 'shopping', 'department stores': 'shopping', 'online shopping': 'shopping', retail: 'shopping',
  'health wellness': 'health', 'health and wellness': 'health', medical: 'health', 'medical services': 'health',
  healthcare: 'health', 'health care': 'health', pharmacy: 'health', pharmacies: 'health',
  airfare: 'travel', airlines: 'travel', hotels: 'travel', lodging: 'travel', 'car rental': 'travel',
  'recreation entertainment': 'entertainment', recreation: 'entertainment', streaming: 'entertainment',
  tuition: 'education', 'schools and education': 'education', 'gifts donations': 'charity',
  'professional services': 'professionalServices', 'personal care': 'personal',
  donations: 'charity', 'charitable donations': 'charity'
}));

const merchantRules = [
  ['dining', /\b(?:uber eats|ubereats|doordash|grubhub|starbucks|chipotle|mcdonalds|panera bread|restaurant|pizzeria|coffee shop)\b/],
  ['groceries', /\b(?:supermarket|grocery|whole foods|trader joes|aldi|kroger|safeway|publix|wegmans|heb grocery)\b/],
  ['travel', /\b(?:airbnb|booking com|expedia|marriott|hilton|hyatt|southwest airlines|united airlines|delta air lines|american airlines)\b/],
  ['transport', /\b(?:uber trip|lyft|ez pass|e zpass|sunpass|metro expresslanes|parking garage|gas station|fuel station|shell oil|chevron)\b/],
  ['entertainment', /\b(?:netflix|spotify|hulu|disney plus|amc theatres|ticketmaster)\b/],
  ['shopping', /\b(?:amzn mktp|amzn mkpl|amazon marketplace|etsy|ebay|target com|walmart com)\b/],
  ['health', /\b(?:la fitness|planet fitness|anytime fitness|pharmacy|dental|optometry|urgent care|medical clinic)\b/],
  ['utilities', /\b(?:water utility|electric utility|electric cooperative|municipal water)\b/]
];
const ambiguousAdjustments = /^fees (?:and )?adjustments$/;

export function classifyCardTransaction({ sourceType, sourceCategory, description, amount }) {
  const type = normalizeCategoryText(sourceType);
  const label = normalizeCategoryText(sourceCategory);
  const merchant = normalizeCategoryText(description);
  const category = issuerCategories.get(label) ?? spendingCategories.find(item => item.toLowerCase() === label && item !== 'uncategorized')
    ?? merchantRules.find(([, rule]) => rule.test(merchant))?.[0] ?? 'uncategorized';
  const payment = /^(?:card payment|credit card payment|payment|autopay|automatic payment)$/.test(type)
    || /^(?:payment|card payments?)$/.test(label)
    || /^(?:(?:automatic|auto|online|internet|mobile|web|ach|phone|e|check) payment\b|(?:directpay|direct pay|autopay)\b|payment (?:thank you|received|processed)\b)/.test(merchant);
  const transfer = /\b(?:transfer|cash advance)\b/.test(type) || /^(?:balance transfer|cash advance)\b/.test(merchant);
  const reward = /^(?:statement credit|reward credit|cashback|cash back|rewards?)$/.test(type)
    || /^(?:statement credits?|rewards credits?)$/.test(label)
    || /^(?:statement credit|rewards? redemption|cash ?back (?:bonus|redemption|reward))\b/.test(merchant);
  const refund = /^(?:return|refund|purchase return|merchandise return)$/.test(type)
    || /^(?:return|refund|merchandise credit)\b/.test(merchant)
    || /\b(?:purchase refund|purchase return)\b/.test(merchant)
    || /^(?:refunds?|returns?)$/.test(label);
  const cardInterest = /^(?:interest|interest charge)$/.test(type) || /^(?:interest charge|purchase interest|cash advance interest)\b/.test(merchant);
  const cardFee = /^(?:fee|card fee)$/.test(type) || /^(?:annual|late|foreign transaction|cash advance|balance transfer) fee\b/.test(merchant)
    || /^(?:fees|bank fees|card fees)$/.test(label);

  if (payment) return { kind: amount < 0 ? 'payment' : 'needsReview', category: 'uncategorized' };
  if (amount > 0 && cardInterest) return { kind: 'cardInterest', category: 'interest' };
  if (amount > 0 && cardFee) return { kind: 'cardFee', category: 'fees' };
  if (transfer) return { kind: 'transfer', category: 'uncategorized' };
  if (reward) return { kind: amount < 0 ? 'statementCredit' : 'needsReview', category: 'uncategorized' };
  if (refund) return amount < 0 ? { kind: 'refund', category } : { kind: 'needsReview', category: 'uncategorized' };
  if (ambiguousAdjustments.test(label)) return { kind: 'needsReview', category: 'uncategorized' };
  if (amount > 0 && (!type || /^(?:sale|purchase|debit|charge)$/.test(type) || category !== 'uncategorized')) return { kind: 'purchase', category };
  if (amount < 0 && category !== 'uncategorized') return { kind: 'refund', category };
  return { kind: 'needsReview', category: 'uncategorized' };
}

export function recheckCardTransaction(row, source = {}, rememberedCategory) {
  if (row.edited) return row;
  const { sourceCategory = row.sourceCategory, sourceType = row.sourceType } = source;
  const detected = classifyCardTransaction({ ...row, sourceCategory, sourceType });
  const canReclassify = row.kind === 'needsReview' || row.kind === 'purchase';
  const knownAdjustment = ambiguousAdjustments.test(normalizeCategoryText(sourceCategory));
  const kind = canReclassify && (detected.kind !== 'needsReview' || knownAdjustment) ? detected.kind : row.kind;
  const remembered = rememberedCategory?.({ ...row, kind, sourceCategory });
  const category = isSpending(kind) ? remembered ?? (detected.category === 'uncategorized' ? row.category : detected.category) : 'uncategorized';
  if (kind === row.kind && category === row.category && sourceCategory === row.sourceCategory && sourceType === row.sourceType) return row;
  return { ...row, kind, category, ...(sourceCategory && { sourceCategory }), ...(sourceType && { sourceType }) };
}

export function assignCardCategories(rows, ids, category) {
  if (!spendingCategories.includes(category)) return 0;
  let changed = 0;
  for (const row of rows) {
    if (!ids.has(row.id) || !isSpending(row.kind) || row.category === category) continue;
    row.category = category;
    row.edited = true;
    changed += 1;
  }
  return changed;
}
