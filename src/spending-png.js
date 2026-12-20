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

function drawPie(ctx, series, heading, x, y, availableWidth, money, percent, ink) {
  ctx.fillStyle = ink;
  ctx.font = `600 ${font(22)}`;
  ctx.fillText(heading, x, y, availableWidth);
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
    const line = y + 36 + index * 23;
    dot(ctx, x + 158, line, item.color);
    ctx.fillStyle = ink;
    ctx.font = font(15);
    ctx.fillText(item.label, x + 178, line, availableWidth - 340);
    ctx.textAlign = 'right';
    ctx.fillText(`${money(item.amount)}  ·  ${percent.format(item.amount / total)}`, x + availableWidth - 8, line, 151);
    ctx.textAlign = 'left';
  }
}

export function drawSpendingPng(canvas, { report, range, byCategory, byCard, monthFormatter, money, t, colors, categoryColor,
  stacks = spendingStacks(report.months), heading = 'cardSpending', sourcePieTitle = 'spendingCardPie' }) {
  const monthsPerRow = Math.min(10, report.months.length);
  const rows = Math.ceil(report.months.length / monthsPerRow);
  const pieHeight = byCategory.length ? Math.max(220, 66 + Math.max(byCategory.length, byCard.length) * 23) : 0;
  const top = 258 + pieHeight;
  const legendColumns = 5;
  const legendRows = Math.ceil(stacks.categories.length / legendColumns);
  const barsTop = top + 78 + legendRows * 23;
  const rowHeight = stacks.height + 64;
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
  ctx.fillText(`${range.startDate} – ${range.endDate}`, padding, 100, pageWidth);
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
    drawPie(ctx, byCategory, t('spendingCategoryPie'), padding, 222, column, money, percent, colors.ink);
    if (byCard.length) drawPie(ctx, byCard, t(sourcePieTitle), padding + column + 36, 222, column, money, percent, colors.ink);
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
    ctx.fillStyle = month.net > 0 ? colors.positive : month.net < 0 ? colors.negative : colors.muted;
    ctx.fillText(month.net === null ? t('spendingNoData') : money(month.net), x + slot / 2, y + stacks.height + 39, slot - 8);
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
