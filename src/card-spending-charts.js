import { spendingCategories } from './card-categories.js';
import { cardSpendingReport, displaySpendingMonth, spendingAxis } from './card-spending-report.js';
import { downloadPng } from './export.js';
import { drawSpendingPng } from './spending-png.js';

const $ = id => document.getElementById(id);
const svgNamespace = 'http://www.w3.org/2000/svg';
const palette = [
  '#416dba', '#d18134', '#308783', '#935ea7', '#a18031', '#cc6379', '#518b52', '#7662bd',
  '#347b9f', '#ae5860', '#817247', '#5a79a7', '#bd693b', '#4a8a75', '#9b6388', '#a5932d',
  '#696d80', '#7c8490', '#5f8994'
];

function shape(tag, attributes) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function pie(drawing, legend, series, money, chooseCategory) {
  const total = series.reduce((sum, item) => sum + item.amount, 0);
  const percent = new Intl.NumberFormat(document.documentElement.lang, { style: 'percent', maximumFractionDigits: 1 });
  let offset = 0;
  drawing.replaceChildren();
  legend.replaceChildren(...series.map(item => {
    const share = item.amount / total;
    drawing.append(shape('circle', {
      cx: 60, cy: 60, r: 45, fill: 'none', stroke: item.color, 'stroke-width': 24,
      pathLength: 100, 'stroke-dasharray': `${share * 100} ${100 - share * 100}`,
      'stroke-dashoffset': -offset, transform: 'rotate(-90 60 60)'
    }));
    offset += share * 100;
    const li = document.createElement('li');
    const entry = document.createElement(chooseCategory ? 'button' : 'div');
    if (chooseCategory) {
      entry.type = 'button';
      entry.dataset.category = item.key;
      entry.setAttribute('aria-controls', 'card-rows');
      entry.addEventListener('click', () => chooseCategory(item.key));
    }
    const swatch = shape('svg', { viewBox: '0 0 12 12', 'aria-hidden': 'true' });
    swatch.append(shape('rect', { x: 0, y: 0, width: 12, height: 12, rx: 3, fill: item.color }));
    const title = document.createElement('span');
    const value = document.createElement('strong');
    const proportion = document.createElement('small');
    title.textContent = item.label;
    value.textContent = money(item.amount);
    proportion.textContent = percent.format(share);
    entry.append(swatch, title, value, proportion);
    li.append(entry);
    return li;
  }));
}

function monthlyBars(months, formatter, money, t) {
  const axis = spendingAxis(months);
  const y = fraction => 5 + fraction * 100;
  $('card-monthly-bars').replaceChildren(...months.map(month => {
    const item = document.createElement('li');
    const graph = shape('svg', { viewBox: '0 0 100 110', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const zero = y(axis.zero);
    const line = shape('line', {
      x1: 0, y1: zero, x2: 100, y2: zero, stroke: 'var(--muted)',
      'stroke-width': 1, 'vector-effect': 'non-scaling-stroke'
    });
    const monthName = document.createElement('span');
    const amount = document.createElement('strong');
    item.dataset.month = month.start;
    monthName.textContent = displaySpendingMonth(month, formatter);
    amount.textContent = month.net === null ? t('spendingNoData') : money(month.net);
    if (month.net === null) {
      item.className = 'spending-gap';
      line.setAttribute('stroke-dasharray', '3 3');
    } else if (month.net) {
      const barHeight = Math.max(1, Math.abs(zero - y(axis.at(month.net))));
      item.className = month.net > 0 ? 'positive' : 'negative';
      graph.append(shape('rect', {
        x: 25, y: month.net > 0 ? zero - barHeight : zero, width: 50, height: barHeight, rx: 1,
        fill: month.net > 0 ? 'var(--positive)' : 'var(--negative)'
      }));
    } else {
      graph.append(shape('circle', { cx: 50, cy: zero, r: 2, fill: 'var(--muted)' }));
    }
    graph.prepend(line);
    item.append(graph, monthName, amount);
    return item;
  }));
}

export function installSpendingCharts({ t, money, chooseCategory }) {
  let current;
  let exporting = false;
  const download = $('card-spending-png');
  download.addEventListener('click', async () => {
    if (exporting || !current?.report.recordedMonths) return;
    const { report, range, byCategory, byCard, monthFormatter } = current;
    download.disabled = true;
    exporting = true;
    $('card-spending-png-error').textContent = '';
    try {
      const canvas = document.createElement('canvas');
      const cardShares = byCard.map(item => ({ amount: item.amount, color: item.color, label: item.publicLabel }));
      drawSpendingPng(canvas, { report, range, byCategory, byCard: cardShares, monthFormatter, money, t });
      await downloadPng(canvas, `ledger-card-spending-${range.endDate}.png`);
    } catch {
      $('card-spending-png-error').textContent = t('spendingPngError');
    } finally {
      exporting = false;
      download.disabled = !current?.report.recordedMonths;
    }
  });

  return (rows, range, names) => {
    const report = cardSpendingReport(rows, range);
    const keys = [...names.keys()];
    const byCategory = report.categoryCharges.map(item => ({ ...item, label: t(item.key),
      color: palette[spendingCategories.indexOf(item.key) % palette.length] ?? palette.at(-1) }));
    const byCard = names.size > 1 ? report.cardCharges.map(item => {
      const position = keys.indexOf(item.key);
      return { ...item, label: names.get(item.key), color: palette[position % palette.length],
        publicLabel: t('spendingAnonymousCard').replaceAll('{count}', position + 1) };
    }) : [];
    const monthFormatter = new Intl.DateTimeFormat(document.documentElement.lang, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    current = { report, range, byCategory, byCard, monthFormatter };

    const average = $('card-monthly-average');
    average.textContent = report.average === null ? '—' : money(report.average);
    average.classList.toggle('positive', report.average > 0);
    average.classList.toggle('negative', report.average < 0);
    $('card-spending-pies').hidden = !byCategory.length;
    $('card-share-pie').hidden = !byCard.length;
    $('card-spending-pies').classList.toggle('single-spending-pie', !byCard.length);
    if (byCategory.length) pie($('category-pie'), $('category-pie-legend'), byCategory, money, chooseCategory);
    if (byCard.length) pie($('card-pie'), $('card-pie-legend'), byCard, money);
    $('card-monthly-section').hidden = !report.recordedMonths;
    $('card-chart-empty').hidden = Boolean(report.recordedMonths);
    download.disabled = exporting || !report.recordedMonths;
    $('card-spending-png-error').textContent = '';
    if (report.recordedMonths) {
      const coverage = t('spendingMonthlyCoverage').replaceAll('{months}', report.recordedMonths).replaceAll('{total}', report.periodMonths);
      $('card-monthly-coverage').textContent = coverage;
      monthlyBars(report.months, monthFormatter, money, t);
    }
  };
}
