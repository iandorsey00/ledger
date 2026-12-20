import { displaySpendingMonth, spendingAxis } from './card-spending-report.js';

const width = 1200;
const padding = 52;
const pageWidth = width - padding * 2;
const colors = { background: '#f4f3ef', ink: '#1c1c1a', muted: '#686863', line: '#d9d8d2', positive: '#167148', negative: '#b43a32' };
const font = size => `${size}px Helvetica Neue, Arial, sans-serif`;

function drawPie(ctx, series, heading, x, y, availableWidth, money, percent) {
  ctx.fillStyle = colors.ink;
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
    ctx.fillStyle = item.color;
    ctx.fillRect(x + 158, line - 10, 11, 11);
    ctx.fillStyle = colors.ink;
    ctx.font = font(15);
    ctx.fillText(item.label, x + 178, line, availableWidth - 340);
    ctx.textAlign = 'right';
    ctx.fillText(`${money(item.amount)}  ·  ${percent.format(item.amount / total)}`, x + availableWidth - 8, line, 151);
    ctx.textAlign = 'left';
  }
}

export function drawSpendingPng(canvas, { report, range, byCategory, byCard, monthFormatter, money, t }) {
  const monthsPerRow = Math.min(10, report.months.length);
  const rows = Math.ceil(report.months.length / monthsPerRow);
  const pieHeight = byCategory.length ? Math.max(220, 66 + Math.max(byCategory.length, byCard.length) * 23) : 0;
  const top = 258 + pieHeight;
  const height = top + rows * 152 + padding;
  const scale = Math.min(1, 8192 / height, Math.sqrt(10_000_000 / (width * height)));
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.ink;
  ctx.font = `700 ${font(40)}`;
  ctx.fillText(t('cardSpending'), padding, 68, pageWidth);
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
    drawPie(ctx, byCategory, t('spendingCategoryPie'), padding, 222, column, money, percent);
    if (byCard.length) drawPie(ctx, byCard, t('spendingCardPie'), padding + column + 36, 222, column, money, percent);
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
  const axis = spendingAxis(report.months);
  const slot = pageWidth / monthsPerRow;
  report.months.forEach((month, index) => {
    const x = padding + slot * (index % monthsPerRow);
    const y = top + 35 + Math.floor(index / monthsPerRow) * 152;
    const zero = y + 76 * axis.zero;
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, zero, slot, 1);
    if (month.net) {
      const barHeight = Math.max(1, Math.abs(zero - (y + 76 * axis.at(month.net))));
      ctx.fillStyle = month.net > 0 ? colors.positive : colors.negative;
      ctx.fillRect(x + slot * 0.25, month.net > 0 ? zero - barHeight : zero, slot * 0.5, barHeight);
    }
    ctx.textAlign = 'center';
    ctx.font = font(12);
    ctx.fillStyle = colors.muted;
    ctx.fillText(displaySpendingMonth(month, monthFormatter), x + slot / 2, y + 95, slot - 8);
    ctx.fillStyle = month.net > 0 ? colors.positive : month.net < 0 ? colors.negative : colors.muted;
    ctx.fillText(month.net === null ? t('spendingNoData') : money(month.net), x + slot / 2, y + 115, slot - 8);
    ctx.textAlign = 'left';
  });
}
