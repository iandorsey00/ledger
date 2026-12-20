import test from 'node:test';
import assert from 'node:assert/strict';
import { cardSpendingReport, spendingAxis } from '../src/card-spending-report.js';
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
    { start: '2025-12', end: '2025-12', net: 120.05 },
    { start: '2026-01', end: '2026-02', net: null },
    { start: '2026-03', end: '2026-03', net: -22.3 },
    { start: '2026-04', end: '2026-04', net: 0 }
  ]);
  assert.equal(report.net, 97.75);
  assert.equal(report.average, 32.58);
  assert.equal(report.recordedMonths, 3);
  assert.equal(report.periodMonths, 5);
  const axis = spendingAxis(report.months);
  assert.ok(axis.at(120.05) < axis.zero && axis.at(-22.3) > axis.zero);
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
  assert.equal(spendingAxis(refunds.months).zero, 0);
});

test('spending PNG draws generic card labels and both directions of net spending', () => {
  const report = cardSpendingReport([
    row('2026-01-09', 'private-account-one', 'purchase', 3400),
    row('2026-01-10', 'private-account-two', 'purchase', 8200),
    row('2026-02-19', 'private-account-one', 'refund', -7600)
  ], period);
  const labels = [];
  const fills = new Set();
  const ctx = {
    scale() {}, beginPath() {}, arc() {}, stroke() {}, fillRect() { fills.add(this.fillStyle); },
    fillText(value) { labels.push(value); }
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
  assert.ok(fills.has('#167148') && fills.has('#b43a32'));
});
