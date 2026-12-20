import { spendingCategories } from './card-categories.js';
import { cardSpendingReport, displaySpendingMonth, spendingStacks } from './card-spending-report.js';
import { downloadPng } from './export.js';
import { drawSpendingPng } from './spending-png.js';

const $ = id => document.getElementById(id);
const svgNamespace = 'http://www.w3.org/2000/svg';
const categoryToken = key => `--spending-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
const tokenColor = token => `var(${token}, var(--muted))`;
export const spendingCategoryColor = key => tokenColor(categoryToken(key));

function installMonthlyTooltip(t, money) {
  const tooltip = $('card-monthly-tooltip');
  let active;
  const hide = () => { active = null; tooltip.hidden = true; };
  function position() {
    const rect = active.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + (rect.width - width) / 2));
    const above = rect.top - height - 8;
    const top = Math.max(8, Math.min(window.innerHeight - height - 8, above >= 8 ? above : rect.bottom + 8));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }
  function reposition() {
    if (!active) return;
    if (active.matches(':hover')) position();
    else hide();
  }
  window.addEventListener('scroll', reposition, { capture: true, passive: true });
  window.addEventListener('resize', reposition);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  return {
    show(anchor, segment) {
      active = anchor;
      $('card-monthly-tooltip-category').textContent = t(segment.key);
      $('card-monthly-tooltip-amount').textContent = money(segment.amount);
      tooltip.style.setProperty('--tooltip-category-color', spendingCategoryColor(segment.key));
      tooltip.hidden = false;
      position();
    },
    hide
  };
}

function shape(tag, attributes) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function colorSwatch(color) {
  const swatch = shape('svg', { viewBox: '0 0 12 12', 'aria-hidden': 'true' });
  swatch.append(shape('circle', { cx: 6, cy: 6, r: 6, fill: color }));
  return swatch;
}

function pie(drawing, legend, series, money, chooseCategory) {
  const total = series.reduce((sum, item) => sum + item.amount, 0);
  const percent = new Intl.NumberFormat(document.documentElement.lang, { style: 'percent', maximumFractionDigits: 1 });
  let offset = 0;
  drawing.replaceChildren();
  legend.replaceChildren(...series.map(item => {
    const share = item.amount / total;
    const color = tokenColor(item.token);
    drawing.append(shape('circle', {
      cx: 60, cy: 60, r: 45, fill: 'none', stroke: color, 'stroke-width': 24,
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
    const title = document.createElement('span');
    const value = document.createElement('strong');
    const proportion = document.createElement('small');
    title.textContent = item.label;
    value.textContent = money(item.amount);
    proportion.textContent = percent.format(share);
    entry.append(colorSwatch(color), title, value, proportion);
    li.append(entry);
    return li;
  }));
}

function monthlyBars(layout, formatter, money, t, selected, tooltip, onSelect) {
  const y = fraction => 5 + fraction * (layout.height - 10);
  $('card-monthly-bars').replaceChildren(...layout.bars.map(month => {
    const item = document.createElement('li');
    const graph = shape('svg', { viewBox: `0 0 100 ${layout.height}`, height: layout.height, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const zero = y(layout.zero);
    const line = shape('line', {
      x1: 0, y1: zero, x2: 100, y2: zero, stroke: 'var(--muted)',
      'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none'
    });
    const monthName = document.createElement('span');
    const amount = document.createElement('strong');
    item.dataset.month = month.start;
    monthName.textContent = displaySpendingMonth(month, formatter);
    amount.textContent = month.net === null ? t('spendingNoData') : money(month.net);
    if (month.net === null) {
      item.className = 'spending-gap';
      line.setAttribute('stroke-dasharray', '3 3');
    } else if (!month.segments.length) {
      graph.append(shape('circle', { cx: 50, cy: zero, r: 2, fill: 'var(--muted)' }));
    }
    for (const segment of month.segments) {
      const bar = shape('rect', {
        x: 21, width: 58, y: y(Math.min(segment.from, segment.to)),
        height: Math.abs(y(segment.from) - y(segment.to)), fill: spendingCategoryColor(segment.key),
        'data-category': segment.key, 'data-direction': segment.amount > 0 ? 'positive' : 'negative'
      });
      bar.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') tooltip.show(bar, segment);
      });
      bar.addEventListener('pointerleave', tooltip.hide);
      graph.append(bar);
    }
    graph.append(line);
    if (month.net === null) item.append(graph, monthName, amount);
    else {
      amount.className = month.net > 0 ? 'positive' : month.net < 0 ? 'negative' : '';
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.month = month.start;
      button.setAttribute('aria-controls', 'card-monthly-detail');
      button.setAttribute('aria-pressed', String(selected === month.start));
      button.addEventListener('click', () => onSelect(month));
      button.append(graph, monthName, amount);
      item.append(button);
    }
    return item;
  }));
  $('card-monthly-legend').replaceChildren(...layout.categories.map(key => {
    const item = document.createElement('li');
    item.append(colorSwatch(spendingCategoryColor(key)), t(key));
    return item;
  }));
}

function monthlyDetails(month, formatter, money, t) {
  $('card-monthly-detail').hidden = !month;
  if (!month) return;
  $('card-monthly-detail-title').textContent = displaySpendingMonth(month, formatter);
  $('card-monthly-detail-empty').hidden = Boolean(month.segments.length);
  $('card-monthly-detail-list').replaceChildren(...month.segments.map(segment => {
    const item = document.createElement('li');
    const value = document.createElement('strong');
    value.textContent = money(segment.amount);
    value.className = segment.amount > 0 ? 'positive' : 'negative';
    item.append(colorSwatch(spendingCategoryColor(segment.key)), t(segment.key), value);
    return item;
  }));
}

export function installSpendingCharts({ t, money, chooseCategory }) {
  let current;
  let exporting = false;
  let selectedMonth;
  const tooltip = installMonthlyTooltip(t, money);
  const download = $('card-spending-png');
  download.addEventListener('click', async () => {
    if (exporting || !current?.report.recordedMonths) return;
    const { report, range, byCategory, byCard, monthFormatter, stacks, heading, sourcePieTitle } = current;
    download.disabled = true;
    exporting = true;
    $('card-spending-png-error').textContent = '';
    try {
      const canvas = document.createElement('canvas');
      const style = getComputedStyle(document.documentElement);
      const read = token => style.getPropertyValue(token).trim();
      const colors = {
        background: read('--bg'), ink: read('--text'), muted: read('--muted'), line: read('--line'),
        positive: read('--positive'), negative: read('--negative')
      };
      const color = token => read(token) || colors.muted;
      drawSpendingPng(canvas, {
        report, range, monthFormatter, money, t, stacks, heading, sourcePieTitle, colors,
        categoryColor: key => color(categoryToken(key)),
        byCategory: byCategory.map(item => ({ ...item, color: color(item.token) })),
        byCard: byCard.map(item => ({ amount: item.amount, color: color(item.token), label: item.publicLabel }))
      });
      await downloadPng(canvas, `ledger-${heading === 'cardSpending' ? 'card-' : ''}spending-${range.endDate}.png`);
    } catch {
      $('card-spending-png-error').textContent = t('spendingPngError');
    } finally {
      exporting = false;
      download.disabled = !current?.report.recordedMonths;
    }
  });

  return (rows, range, names, { heading, accountSpending }) => {
    tooltip.hide();
    const report = cardSpendingReport(rows, range);
    const stacks = spendingStacks(report.months);
    const keys = [...names.keys()];
    const byCategory = report.categoryCharges.map(item => ({ ...item, label: t(item.key), token: categoryToken(item.key) }));
    const byCard = names.size > 1 ? report.cardCharges.map(item => {
      const position = keys.indexOf(item.key);
      return { ...item, label: names.get(item.key), token: categoryToken(spendingCategories[position % spendingCategories.length]),
        publicLabel: t(accountSpending ? 'spendingAnonymousAccount' : 'spendingAnonymousCard').replaceAll('{count}', position + 1) };
    }) : [];
    const monthFormatter = new Intl.DateTimeFormat(document.documentElement.lang, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    const sourcePieTitle = accountSpending ? 'spendingAccountPie' : 'spendingCardPie';
    $('card-pie-title').textContent = t(sourcePieTitle);
    current = { report, range, byCategory, byCard, monthFormatter, stacks, heading, sourcePieTitle };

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
    const previous = stacks.bars.find(month => month.start === selectedMonth && month.net !== null);
    selectedMonth = previous?.start;
    monthlyDetails(previous, monthFormatter, money, t);
    if (report.recordedMonths) {
      const coverage = t('spendingMonthlyCoverage').replaceAll('{months}', report.recordedMonths).replaceAll('{total}', report.periodMonths);
      $('card-monthly-coverage').textContent = coverage;
      monthlyBars(stacks, monthFormatter, money, t, selectedMonth, tooltip, month => {
        selectedMonth = month.start === selectedMonth ? undefined : month.start;
        for (const button of $('card-monthly-bars').querySelectorAll('button[data-month]')) {
          button.setAttribute('aria-pressed', String(button.dataset.month === selectedMonth));
        }
        monthlyDetails(selectedMonth ? month : undefined, monthFormatter, money, t);
      });
    }
    return report;
  };
}
