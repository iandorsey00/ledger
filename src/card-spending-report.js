import { isSpending, spendingCategories } from './card-categories.js';
import { cents, fromCents } from './domain.js';

const monthIndex = date => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const monthKey = index => `${String(Math.floor(index / 12)).padStart(4, '0')}-${String(index % 12 + 1).padStart(2, '0')}`;
const shares = values => [...values]
  .sort(([keyA, a], [keyB, b]) => Number(b - a) || keyA.localeCompare(keyB))
  .map(([key, amount]) => ({ key, amount: fromCents(amount) }));
const palette = [
  '#416dba', '#d18134', '#308783', '#935ea7', '#a18031', '#cc6379', '#518b52', '#7662bd',
  '#347b9f', '#ae5860', '#817247', '#5a79a7', '#bd693b', '#4a8a75', '#9b6388', '#a5932d',
  '#696d80', '#7c8490', '#5f8994'
];
export const spendingColor = index => palette[index % palette.length] ?? palette.at(-1);
export const spendingCategoryColor = key => spendingColor(spendingCategories.indexOf(key));

export function cardSpendingReport(rows, { startDate, endDate }) {
  const categoryCharges = new Map();
  const cardCharges = new Map();
  const monthlyCategories = new Map();
  let net = 0n;
  for (const row of rows) {
    if (!isSpending(row.kind) || row.date < startDate || row.date > endDate) continue;
    const amount = BigInt(row.amount);
    const month = monthIndex(row.date);
    if (!monthlyCategories.has(month)) monthlyCategories.set(month, new Map());
    const categories = monthlyCategories.get(month);
    categories.set(row.category, (categories.get(row.category) ?? 0n) + amount);
    net += amount;
    if (amount > 0n) {
      categoryCharges.set(row.category, (categoryCharges.get(row.category) ?? 0n) + amount);
      cardCharges.set(row.accountId, (cardCharges.get(row.accountId) ?? 0n) + amount);
    }
  }

  const first = monthIndex(startDate);
  const last = monthIndex(endDate);
  const months = [];
  let cursor = first;
  for (const [month, categories] of [...monthlyCategories].sort(([a], [b]) => a - b)) {
    if (month > cursor) months.push({ start: monthKey(cursor), end: monthKey(month - 1), net: null });
    const amount = [...categories.values()].reduce((sum, value) => sum + value, 0n);
    const segments = spendingCategories.filter(key => categories.get(key))
      .map(key => ({ key, amount: fromCents(categories.get(key)) }));
    months.push({ start: monthKey(month), end: monthKey(month), net: fromCents(amount), categories: segments });
    cursor = month + 1;
  }
  if (cursor <= last) months.push({ start: monthKey(cursor), end: monthKey(last), net: null });

  const divisor = BigInt(monthlyCategories.size);
  const magnitude = net < 0n ? -net : net;
  const average = divisor ? fromCents((magnitude + divisor / 2n) / divisor * (net < 0n ? -1n : 1n)) : null;
  return {
    categoryCharges: shares(categoryCharges), cardCharges: shares(cardCharges), months,
    recordedMonths: monthlyCategories.size, periodMonths: last - first + 1, average, net: fromCents(net)
  };
}

export function spendingStacks(months) {
  let min = 0n;
  let max = 0n;
  let largestStack = 0;
  const used = new Set();
  const bars = months.map(month => {
    let positive = 0n;
    let negative = 0n;
    const segments = (month.categories ?? []).map(item => {
      const amount = cents(item.amount);
      const from = amount > 0n ? positive : negative;
      const to = from + amount;
      if (amount > 0n) positive = to;
      else negative = to;
      used.add(item.key);
      return { ...item, from, to };
    });
    if (positive > max) max = positive;
    if (negative < min) min = negative;
    largestStack = Math.max(largestStack, segments.length);
    return { ...month, segments };
  });
  const position = value => max === min ? 0.5 : Number(max - value) / Number(max - min);
  return {
    bars: bars.map(month => ({ ...month, segments: month.segments.map(({ from, to, ...item }) => ({ ...item, from: position(from), to: position(to) })) })),
    zero: position(0n),
    categories: spendingCategories.filter(key => used.has(key)),
    height: Math.min(320, Math.max(190, 140 + 15 * largestStack))
  };
}

export function displaySpendingMonth(month, formatter) {
  const start = new Date(`${month.start}-01T00:00:00Z`);
  if (month.start === month.end) return formatter.format(start);
  return formatter.formatRange(start, new Date(`${month.end}-01T00:00:00Z`));
}
