import { validDate } from './domain.js';

export const maxStatementSize = 5_000_000;

function parseRows(text, delimiter) {
  const rows = [];
  let cells = [];
  let value = '';
  let quoted = false;
  let closed = false;
  function finishCell() {
    cells.push(value.trim());
    value = '';
    closed = false;
  }
  function finishRow() {
    finishCell();
    if (cells.length > 1 || cells[0]) rows.push(cells);
    cells = [];
  }
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') { value += '"'; i += 1; }
      else { quoted = false; closed = true; }
    } else if (char === delimiter) finishCell();
    else if (char === '\n' || char === '\r') {
      finishRow();
      if (char === '\r' && text[i + 1] === '\n') i += 1;
    } else if (char === '"' && !value.trim() && !closed) {
      value = '';
      quoted = true;
    } else if (closed && char === ' ') continue;
    else {
      if (closed || char === '"') throw new Error('Invalid quoting');
      value += char;
    }
  }
  if (quoted) throw new Error('Unclosed quote');
  finishRow();
  return rows;
}

export function parseCsv(text, delimiter = ',') {
  if (typeof text !== 'string' || text.length > maxStatementSize || text.includes('\0')) throw new Error('Invalid CSV');
  const [headers, ...rows] = parseRows(text.replace(/^\uFEFF/, ''), delimiter);
  if (!rows.length || headers.length < 2 || headers.some(header => !header)
    || new Set(headers).size !== headers.length) throw new Error('Invalid CSV');
  for (const row of rows) {
    if (row.length === headers.length) continue;
    if (row.length < headers.length || row.slice(headers.length).some(Boolean)) throw new Error('Invalid CSV');
    // Some statement exports append an extra delimiter after the last field.
    row.length = headers.length;
  }
  return { headers, rows };
}

export function normalizeBalanceCsv(parsed, mapping) {
  const dateIndex = parsed.headers.indexOf(mapping.date);
  const balanceIndex = parsed.headers.indexOf(mapping.balance);
  if (dateIndex < 0 || balanceIndex < 0 || dateIndex === balanceIndex) throw new Error('Invalid mapping');
  return parsed.rows.flatMap(row => {
    const balance = parseBalance(row[balanceIndex]);
    if (balance === null) return [];
    const date = normalizedDate(row[dateIndex]);
    return [{ date, balance }];
  });
}

const numericDate = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;

export function inferDateFormat(parsed, mapping, valueColumn = mapping.balance) {
  const dateIndex = parsed.headers.indexOf(mapping.date);
  const valueIndex = parsed.headers.indexOf(valueColumn);
  const parts = parsed.rows.filter(row => row[valueIndex]?.trim()).map(row => numericDate.exec(row[dateIndex])).filter(Boolean);
  if (!parts.length) return 'month';
  const monthFirst = parts.every(([, first]) => Number(first) <= 12);
  const dayFirst = parts.every(([, , second]) => Number(second) <= 12);
  if (monthFirst && dayFirst && parts.every(([, first, second]) => Number(first) === Number(second))) return 'month';
  if (monthFirst === dayFirst) return monthFirst ? '' : 'invalid';
  return monthFirst ? 'month' : 'day';
}

export function normalizedDate(value, format = 'month') {
  const parts = numericDate.exec(value);
  const month = format === 'day' ? 2 : 1;
  const date = parts ? `${parts[3]}-${parts[month].padStart(2, '0')}-${parts[3 - month].padStart(2, '0')}` : value;
  if (!validDate(date)) throw new Error('Invalid date');
  return date;
}

export function parseBalance(value) {
  let amount = value.trim();
  if (!amount) return null;
  if (amount.startsWith('(') && amount.endsWith(')')) amount = '-' + amount.slice(1, -1).trim();
  if (!/^[+-]?\s*\$?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) throw new Error('Invalid balance');
  const [whole, fraction = ''] = amount.replace(/[$,\s+-]/g, '').split('.');
  const cents = Number(whole + fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents > 1_000_000_000_000_000) throw new Error('Invalid balance');
  return (amount.startsWith('-') ? -cents : cents) / 100;
}

export function detectCsvDateOrder(parsed, dateColumn, dateFormat = 'month') {
  const dateIndex = parsed.headers.indexOf(dateColumn);
  if (dateIndex < 0) throw new Error('Invalid date mapping');
  const dates = parsed.rows.map(row => normalizedDate(row[dateIndex], dateFormat));
  let direction = null;
  for (let index = 1; index < dates.length; index += 1) {
    const comparison = dates[index].localeCompare(dates[index - 1]);
    if (!comparison) continue;
    const next = comparison > 0 ? 'ascending' : 'descending';
    if (direction && direction !== next) return 'mixed';
    direction = next;
  }
  return direction || 'ambiguous';
}

export function analyzeDailyBalanceCsv(parsed, mapping, orderOverride = null, dateFormat = 'month') {
  const dateIndex = parsed.headers.indexOf(mapping.date);
  const balanceIndex = parsed.headers.indexOf(mapping.balance);
  if (dateIndex < 0 || balanceIndex < 0 || dateIndex === balanceIndex) throw new Error('Invalid mapping');
  const posted = parsed.rows.filter(row => row[balanceIndex]?.trim());
  const detectedOrder = detectCsvDateOrder({ ...parsed, rows: posted }, mapping.date, dateFormat);
  if (!posted.length) throw new Error('No posted balances');
  const uniqueDates = new Set(posted.map(row => normalizedDate(row[dateIndex], dateFormat)));
  const effectiveOrder = ['ascending', 'descending'].includes(detectedOrder) ? detectedOrder
    : orderOverride || (detectedOrder === 'ambiguous' && uniqueDates.size === posted.length ? 'ascending' : null);
  if (!['ascending', 'descending'].includes(effectiveOrder)) return { detectedOrder, effectiveOrder: null, observations: [], ignoredBlankBalances: 0, resolved: false };
  const daily = new Map();
  let ignoredBlankBalances = 0;
  for (const row of parsed.rows) {
    const balance = parseBalance(row[balanceIndex]);
    if (balance === null) { ignoredBlankBalances += 1; continue; }
    const date = normalizedDate(row[dateIndex], dateFormat);
    if (effectiveOrder === 'ascending' || !daily.has(date)) daily.set(date, { date, balance });
  }
  if (!daily.size) throw new Error('No posted balances');
  return { detectedOrder, effectiveOrder, observations: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)), ignoredBlankBalances, resolved: true };
}
