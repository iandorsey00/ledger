import test from 'node:test';
import assert from 'node:assert/strict';
import { cardSpendingReport, spendingCategoryColor, spendingStacks } from '../src/card-spending-report.js';
import { drawSpendingPng } from '../src/spending-png.js';

const row = (date, accountId, kind, amount, category = 'groceries') => ({ date, accountId, kind, amount, category });
const period = { startDate: '2025-12-15', endDate: '2026-04-11' };

test('combined charts use gross charges for the pies and net amounts for the monthly average', () => {
  const report = cardSpendingReport([
    row('2025-12-14', 'one', 'purchase', 99900),
    row('2025-12-15', 'one', 'purchase', 10005),
    row('2025-12-25', 'two', 'cardFee', 2000, 'fees'),
    row('2026-01-09', 'two', 'payment', -50000),
    row('2026-02-03', 'one', 'statementCredit', -10000),
    row('2026-02-03', 'two', 'needsReview', 5050),
    row('2026-03-03', 'two', 'refund', -2230),
    row('2026-04-11', 'one', 'purchase', 1000, 'dining'),
    row('2026-04-11', 'one', 'refund', -1000, 'dining'),
    row('2026-04-12', 'two', 'cardInterest', 99900, 'interest')
  ], period);

  assert.deepEqual(report.categoryCharges, [
    { key: 'groceries', amount: 100.05 }, { key: 'fees', amount: 20 }, { key: 'dining', amount: 10 }
  ]);
  assert.deepEqual(report.cardCharges, [{ key: 'one', amount: 110.05 }, { key: 'two', amount: 20 }]);
  assert.deepEqual(report.months, [
    { start: '2025-12', end: '2025-12', net: 120.05, categories: [{ key: 'groceries', amount: 100.05 }, { key: 'fees', amount: 20 }] },
    { start: '2026-01', end: '2026-02', net: null },
    { start: '2026-03', end: '2026-03', net: -22.3, categories: [{ key: 'groceries', amount: -22.3 }] },
    { start: '2026-04', end: '2026-04', net: 0, categories: [] }
  ]);
  assert.equal(report.net, 97.75);
  assert.equal(report.average, 32.58);
  assert.equal(report.recordedMonths, 3);
  assert.equal(report.periodMonths, 5);
  const layout = spendingStacks(report.months);
  assert.ok(layout.bars[0].segments.at(-1).to < layout.zero && layout.bars[2].segments[0].to > layout.zero);
});

test('empty and refund-only periods distinguish missing data from real zero amounts', () => {
  const empty = cardSpendingReport([row('2026-03-01', 'one', 'payment', -1200)], period);
  assert.equal(empty.recordedMonths, 0);
  assert.equal(empty.average, null);
  assert.deepEqual(empty.months, [{ start: '2025-12', end: '2026-04', net: null }]);

  const refunds = cardSpendingReport([
    row('2026-01-13', 'one', 'refund', -1000), row('2026-02-04', 'one', 'refund', -1001)
  ], period);
  assert.equal(refunds.average, -10.01);
  assert.deepEqual(refunds.categoryCharges, []);
  assert.equal(spendingStacks(refunds.months).zero, 0);
});

test('diverging stacks scale to category totals and grow taller for dense months', () => {
  const report = cardSpendingReport([
    row('2026-01-10', 'one', 'purchase', 10000),
    row('2026-01-11', 'two', 'refund', -10000, 'shopping'),
    ...['dining', 'health', 'travel', 'groceries', 'utilities', 'shopping'].map(category => row('2026-02-09', 'one', 'purchase', 1000, category))
  ], period);
  const layout = spendingStacks(report.months);
  const january = layout.bars.find(month => month.start === '2026-01');
  assert.equal(january.net, 0);
  assert.equal(layout.zero, 0.5);
  assert.deepEqual(january.segments, [
    { key: 'groceries', amount: 100, from: 0.5, to: 0 },
    { key: 'shopping', amount: -100, from: 0.5, to: 1 }
  ]);
  const february = layout.bars.find(month => month.start === '2026-02');
  assert.equal(february.segments.length, 6);
  assert.ok(layout.height > spendingStacks([january]).height);
});

test('spending PNG draws generic card labels and both directions of net spending', () => {
  const report = cardSpendingReport([
    row('2026-01-09', 'private-account-one', 'purchase', 3400),
    row('2026-01-10', 'private-account-two', 'purchase', 8200),
    row('2026-02-19', 'private-account-one', 'refund', -7600, 'shopping')
  ], period);
  const labels = [];
  const textColors = new Set();
  const fills = new Set();
  const ctx = {
    scale() {}, beginPath() {}, arc() {}, stroke() {}, fillRect() { fills.add(this.fillStyle); },
    fillText(value) { labels.push(value); textColors.add(this.fillStyle); }
  };
  const canvas = { getContext: () => ctx };
  drawSpendingPng(canvas, {
    report, range: period, byCategory: [{ amount: 116, label: 'Groceries', color: '#053569' }],
    byCard: [{ amount: 34, label: 'Card 1', color: '#053569' }, { amount: 82, label: 'Card 2', color: '#943600' }],
    monthFormatter: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    t: value => value, money: value => `$${value.toFixed(2)}`
  });
  assert.equal(canvas.width, 1200);
  assert.ok(labels.includes('Card 1') && labels.includes('Card 2'));
  assert.ok(labels.includes('$116.00') && labels.includes('$-76.00'));
  assert.ok(labels.every(value => !value.includes('private-account')));
  assert.ok(fills.has(spendingCategoryColor('groceries')) && fills.has(spendingCategoryColor('shopping')));
  assert.ok(textColors.has('#167148') && textColors.has('#b43a32'));
});
