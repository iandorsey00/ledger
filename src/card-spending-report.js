import { isSpending } from './card-categories.js';
import { fromCents } from './domain.js';

const monthIndex = date => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const monthKey = index => `${String(Math.floor(index / 12)).padStart(4, '0')}-${String(index % 12 + 1).padStart(2, '0')}`;
const shares = values => [...values]
  .sort(([keyA, a], [keyB, b]) => Number(b - a) || keyA.localeCompare(keyB))
  .map(([key, amount]) => ({ key, amount: fromCents(amount) }));

export function cardSpendingReport(rows, { startDate, endDate }) {
  const categoryCharges = new Map();
  const cardCharges = new Map();
  const monthlyNet = new Map();
  let net = 0n;
  for (const row of rows) {
    if (!isSpending(row.kind) || row.date < startDate || row.date > endDate) continue;
    const amount = BigInt(row.amount);
    const month = monthIndex(row.date);
    monthlyNet.set(month, (monthlyNet.get(month) ?? 0n) + amount);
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
  for (const [month, amount] of [...monthlyNet].sort(([a], [b]) => a - b)) {
    if (month > cursor) months.push({ start: monthKey(cursor), end: monthKey(month - 1), net: null });
    months.push({ start: monthKey(month), end: monthKey(month), net: fromCents(amount) });
    cursor = month + 1;
  }
  if (cursor <= last) months.push({ start: monthKey(cursor), end: monthKey(last), net: null });

  const divisor = BigInt(monthlyNet.size);
  const magnitude = net < 0n ? -net : net;
  const average = divisor ? fromCents((magnitude + divisor / 2n) / divisor * (net < 0n ? -1n : 1n)) : null;
  return {
    categoryCharges: shares(categoryCharges), cardCharges: shares(cardCharges), months,
    recordedMonths: monthlyNet.size, periodMonths: last - first + 1, average, net: fromCents(net)
  };
}

export function spendingAxis(months) {
  let min = 0;
  let max = 0;
  for (const { net } of months) {
    if (net === null) continue;
    min = Math.min(min, net);
    max = Math.max(max, net);
  }
  const at = value => max === min ? 0.5 : (max - value) / (max - min);
  return { at, zero: at(0) };
}

export function displaySpendingMonth(month, formatter) {
  const start = new Date(`${month.start}-01T00:00:00Z`);
  if (month.start === month.end) return formatter.format(start);
  return formatter.formatRange(start, new Date(`${month.end}-01T00:00:00Z`));
}
