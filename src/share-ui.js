import { drawSpendingShare } from './card-spending-charts.js';
import { downloadPng, downloadText, drawReport, summaryCsv } from './export.js';

const $ = id => document.getElementById(id);

export function installShare({ t, getReports }) {
  const dialog = $('share-dialog');
  const type = $('report-type');
  const language = $('report-language');
  const preview = $('report-preview');
  const csv = $('export-csv');
  const png = $('export-png');
  const error = $('share-error');
  let reports;

  function drawPreview() {
    const generatedAt = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    if (type.value === 'spending') drawSpendingShare(preview, { ...reports.spending, generatedAt }, language.value);
    else drawReport(preview, { ...reports.balance, generatedAt }, language.value);
  }

  function updatePreview() {
    const spending = type.value === 'spending';
    $('share-help').textContent = t(spending ? 'shareSpendingHelp' : 'shareHelp');
    csv.hidden = spending;
    error.textContent = '';
    drawPreview();
    preview.parentElement.scrollTop = 0;
  }

  $('share-button').addEventListener('click', () => {
    if (png.disabled) return;
    reports = getReports();
    if (!reports.spending && !reports.balance) return;
    $('report-type-field').hidden = !(reports.balance && reports.spending);
    type.value = reports.spending ? 'spending' : 'balance';
    updatePreview();
    dialog.showModal();
  });

  type.addEventListener('change', updatePreview);
  language.addEventListener('change', updatePreview);
  csv.addEventListener('click', () => {
    const report = reports.balance;
    downloadText(`ledger-summary-${report.ending.date}.csv`, summaryCsv(report, language.value), 'text/csv;charset=utf-8');
  });
  png.addEventListener('click', async () => {
    const { balance, spending } = reports;
    const filename = type.value === 'spending'
      ? `ledger-${spending.heading === 'cardSpending' ? 'card-' : ''}spending-${spending.range.endDate}.png`
      : `ledger-summary-${balance.ending.date}.png`;
    error.textContent = '';
    png.disabled = true;
    try {
      drawPreview();
      await downloadPng(preview, filename);
    } catch {
      error.textContent = t('sharePngError');
    } finally {
      png.disabled = false;
    }
  });
}
