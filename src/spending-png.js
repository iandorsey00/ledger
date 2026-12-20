import { displaySpendingMonth, spendingStacks } from './card-spending-report.js';

const width = 1200;
const padding = 52;
const pageWidth = width - padding * 2;
const font = size => `${size}px Helvetica Neue, Arial, sans-serif`;

function dot(ctx, x, y, color) {
  ctx.beginPath();
  ctx.arc(x + 5, y - 5, 5, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawPie(ctx, series, heading, nameColumn, x, y, availableWidth, { money, percent, t, colors }) {
  const nameLeft = x + 178;
  const percentRight = x + availableWidth - 8;
  const amountRight = percentRight - 82;
  const amountWidth = 124;
  const nameWidth = amountRight - amountWidth - nameLeft - 12;
  ctx.fillStyle = colors.ink;
  ctx.font = `600 ${font(22)}`;
  ctx.fillText(heading, x, y, availableWidth);
  ctx.fillStyle = colors.muted;
  ctx.font = `600 ${font(13)}`;
  ctx.fillText(t(nameColumn), nameLeft, y + 34, nameWidth);
  ctx.textAlign = 'right';
  ctx.fillText(t('amount'), amountRight, y + 34, amountWidth);
  ctx.fillText(t('spendingSharePercent'), percentRight, y + 34, 72);
  ctx.textAlign = 'left';
  const total = series.reduce((sum, { amount }) => sum + amount, 0);
  let angle = -Math.PI / 2;
  for (const [index, item] of series.entries()) {
    const next = angle + 2 * Math.PI * item.amount / total;
    ctx.beginPath();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 29;
    ctx.arc(x + 75, y + 108, 55, angle, next);
    ctx.stroke();
    angle = next;
    const line = y + 58 + index * 23;
    dot(ctx, x + 158, line, item.color);
    ctx.fillStyle = colors.ink;
    ctx.font = font(15);
    ctx.fillText(item.label, nameLeft, line, nameWidth);
    ctx.textAlign = 'right';
    ctx.fillText(money(item.amount), amountRight, line, amountWidth);
    ctx.fillStyle = colors.muted;
    ctx.fillText(percent.format(item.amount / total), percentRight, line, 72);
    ctx.textAlign = 'left';
  }
}

export function drawSpendingPng(canvas, { report, range, generatedAt, byCategory, byCard, monthFormatter, secondaryMonthFormatter, money, t, colors, categoryColor,
  stacks = spendingStacks(report.months), heading = 'cardSpending', sourcePieTitle = 'spendingCardPie' }) {
  const monthsPerRow = Math.min(10, report.months.length);
  const rows = Math.ceil(report.months.length / monthsPerRow);
  const pieHeight = byCategory.length ? Math.max(220, 88 + Math.max(byCategory.length, byCard.length) * 23) : 0;
  const top = 258 + pieHeight;
  const legendColumns = 5;
  const legendRows = Math.ceil(stacks.categories.length / legendColumns);
  const barsTop = top + 78 + legendRows * 23;
  const monthLabelHeight = secondaryMonthFormatter ? 17 : 0;
  const rowHeight = stacks.height + 64 + monthLabelHeight;
  const averagesTop = barsTop + rows * rowHeight + 12;
  const averageRows = Math.ceil(report.categoryAverages.length / 2);
  const height = averagesTop + (averageRows ? 55 + 24 * averageRows : 0) + padding;
  const scale = Math.min(1, 8192 / height, Math.sqrt(10_000_000 / (width * height)));
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.ink;
  ctx.font = `700 ${font(40)}`;
  ctx.fillText(t(heading), padding, 68, pageWidth);
  ctx.fillStyle = colors.muted;
  ctx.font = font(18);
  ctx.fillText(`${t('reportingPeriod')} · ${range.startDate} – ${range.endDate}`, padding, 100, pageWidth * 0.6);
  if (generatedAt) {
    ctx.textAlign = 'right';
    ctx.fillText(`${t('shareGeneratedAt')} · ${generatedAt}`, width - padding, 100, pageWidth * 0.35);
    ctx.textAlign = 'left';
  }
  ctx.fillText(t('netSpending'), padding, 143, 380);
  ctx.fillText(t('spendingMonthlyAverage'), padding + 405, 143, 400);
  ctx.font = `650 ${font(30)}`;
  ctx.fillStyle = report.net > 0 ? colors.positive : report.net < 0 ? colors.negative : colors.ink;
  ctx.fillText(money(report.net), padding, 178, 380);
  ctx.fillStyle = report.average > 0 ? colors.positive : report.average < 0 ? colors.negative : colors.ink;
  ctx.fillText(money(report.average), padding + 405, 178, 400);

  if (byCategory.length) {
    const percent = new Intl.NumberFormat(monthFormatter.resolvedOptions().locale, { style: 'percent', maximumFractionDigits: 1 });
    const column = byCard.length ? (pageWidth - 36) / 2 : pageWidth;
    const pieOptions = { money, percent, t, colors };
    drawPie(ctx, byCategory, t('spendingCategoryPie'), 'spendingCategory', padding, 222, column, pieOptions);
    if (byCard.length) drawPie(ctx, byCard, t(sourcePieTitle), 'account', padding + column + 36, 222, column, pieOptions);
    ctx.fillStyle = colors.muted;
    ctx.font = font(14);
    ctx.fillText(t('spendingPieBasis'), padding, top - 35, pageWidth);
  }

  ctx.fillStyle = colors.ink;
  ctx.font = `600 ${font(22)}`;
  ctx.fillText(t('spendingMonthlyChart'), padding, top, pageWidth);
  ctx.fillStyle = colors.muted;
  ctx.font = font(14);
  const explanation = t('spendingMonthlyCoverage').replaceAll('{months}', report.recordedMonths).replaceAll('{total}', report.periodMonths);
  ctx.fillText(explanation, padding, top + 24, pageWidth);
  ctx.fillText(t('spendingStackHelp'), padding, top + 44, pageWidth);
  const legendSlot = pageWidth / legendColumns;
  stacks.categories.forEach((key, index) => {
    const x = padding + legendSlot * (index % legendColumns);
    const y = top + 68 + Math.floor(index / legendColumns) * 23;
    dot(ctx, x, y, categoryColor(key));
    ctx.fillStyle = colors.ink;
    ctx.fillText(t(key), x + 17, y, legendSlot - 23);
  });
  const slot = pageWidth / monthsPerRow;
  stacks.bars.forEach((month, index) => {
    const x = padding + slot * (index % monthsPerRow);
    const y = barsTop + Math.floor(index / monthsPerRow) * rowHeight;
    const zero = y + stacks.height * stacks.zero;
    for (const segment of month.segments) {
      ctx.fillStyle = categoryColor(segment.key);
      const start = y + stacks.height * Math.min(segment.from, segment.to);
      const size = stacks.height * Math.abs(segment.from - segment.to);
      ctx.fillRect(x + slot * 0.22, start, slot * 0.56, size);
    }
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, zero, slot, 1);
    ctx.textAlign = 'center';
    ctx.font = font(12);
    ctx.fillStyle = colors.muted;
    ctx.fillText(displaySpendingMonth(month, monthFormatter), x + slot / 2, y + stacks.height + 19, slot - 8);
    if (secondaryMonthFormatter) {
      ctx.fillText(displaySpendingMonth(month, secondaryMonthFormatter), x + slot / 2, y + stacks.height + 19 + monthLabelHeight, slot - 8);
    }
    ctx.fillStyle = month.net > 0 ? colors.positive : month.net < 0 ? colors.negative : colors.muted;
    ctx.fillText(month.net === null ? t('spendingNoData') : money(month.net), x + slot / 2, y + stacks.height + 39 + monthLabelHeight, slot - 8);
    ctx.textAlign = 'left';
  });

  if (averageRows) {
    ctx.fillStyle = colors.ink;
    ctx.font = `600 ${font(22)}`;
    ctx.fillText(t('spendingCategoryAverageTitle'), padding, averagesTop, pageWidth);
    ctx.font = font(14);
    ctx.fillStyle = colors.muted;
    ctx.fillText(t('spendingCategoryAverageBasis').replaceAll('{months}', report.recordedMonths), padding, averagesTop + 23, pageWidth);
    const column = pageWidth / 2;
    report.categoryAverages.forEach(({ key, average }, index) => {
      const x = padding + Math.floor(index / averageRows) * column;
      const line = averagesTop + 50 + (index % averageRows) * 24;
      dot(ctx, x, line, categoryColor(key));
      ctx.fillStyle = colors.ink;
      ctx.fillText(t(key), x + 17, line, column - 150);
      ctx.textAlign = 'right';
      ctx.fillStyle = average > 0 ? colors.positive : average < 0 ? colors.negative : colors.muted;
      ctx.fillText(money(average), x + column - 24, line, 120);
      ctx.textAlign = 'left';
    });
  }
}
