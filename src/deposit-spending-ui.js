import { normalizeCategoryText } from './card-categories.js';
import { depositSpendingKey } from './deposit-spending.js';
import { fromCents } from './domain.js';

const pageSize = 20;
const money = amount => new Intl.NumberFormat(document.documentElement.lang, { style: 'currency', currency: 'USD' }).format(amount);

export function depositSpendingReview({ card, file, candidates, index, t, changed }) {
  const prefix = `statement-${index}-spending`;
  file.selectedSpending ??= new Set();
  const section = document.createElement('section');
  section.className = 'deposit-spending-review';
  const summary = document.createElement('p');
  summary.className = 'muted';
  summary.setAttribute('role', 'status');
  const selected = candidates.filter(row => file.selectedSpending.has(depositSpendingKey(row)));
  const net = fromCents(selected.reduce((total, row) => total + BigInt(row.amount), 0n));
  summary.textContent = t('depositSelectionCount').replaceAll('{count}', selected.length).replaceAll('{amount}', money(net));

  const label = document.createElement('label');
  label.textContent = t('depositKeyword');
  const search = document.createElement('input');
  search.id = `${prefix}-keyword`;
  search.type = 'search';
  search.autocomplete = 'off';
  search.value = file.spendingQuery ?? '';
  label.append(search);
  const description = document.createElement('p');
  description.className = 'muted';
  description.textContent = t('depositSelectionHelp');
  const controls = document.createElement('div');
  controls.className = 'card-review-controls';
  const addPurchases = button('depositSelectPurchases');
  const clear = button('cardClearSelection');
  addPurchases.id = `${prefix}-select`;
  clear.id = `${prefix}-clear`;
  clear.disabled = !selected.length;
  controls.append(addPurchases, clear);
  const list = document.createElement('ul');
  list.className = 'deposit-spending-choices';
  const pagination = document.createElement('div');
  pagination.className = 'card-pagination';
  const previous = button('previous');
  const next = button('next');
  const position = document.createElement('span');
  position.setAttribute('aria-live', 'polite');
  pagination.append(previous, position, next);
  section.append(description, summary, label, controls, list, pagination);
  card.append(section);

  const all = candidates.map((row, at) => ({ row, at, key: depositSpendingKey(row), description: normalizeCategoryText(row.description) }));
  let matchingPurchases = [];

  function button(key) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'secondary';
    control.textContent = t(key);
    return control;
  }

  function draw() {
    const terms = normalizeCategoryText(search.value).split(' ').filter(Boolean);
    const matches = all.filter(item => terms.every(term => item.description.includes(term)));
    matchingPurchases = terms.length ? matches.filter(item => item.row.kind === 'purchase' && !file.selectedSpending.has(item.key)) : [];
    addPurchases.disabled = !matchingPurchases.length;
    const page = Math.min(file.spendingPage ?? 0, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
    file.spendingPage = page;
    const start = page * pageSize;
    list.replaceChildren(...matches.slice(start, start + pageSize).map(item => {
      const { row, at, key } = item;
      const li = document.createElement('li');
      const choice = document.createElement('label');
      choice.className = 'check-row';
      const input = document.createElement('input');
      input.id = `${prefix}-row-${at}`;
      input.type = 'checkbox';
      input.checked = file.selectedSpending.has(key);
      input.addEventListener('change', () => {
        if (input.checked) file.selectedSpending.add(key);
        else file.selectedSpending.delete(key);
        changed(input.id);
      });
      const text = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = row.description;
      const detail = document.createElement('small');
      detail.textContent = `${row.date} · ${money(row.amount / 100)} · ${t(row.kind === 'purchase' ? 'purchase' : 'depositRefundCandidate')}`;
      text.append(title, detail);
      choice.append(input, text);
      li.append(choice);
      return li;
    }));
    if (!matches.length) {
      const empty = document.createElement('li');
      empty.textContent = t('depositNoMatchingRows');
      list.append(empty);
    }
    pagination.hidden = matches.length <= pageSize;
    previous.disabled = !page;
    next.disabled = start + pageSize >= matches.length;
    position.textContent = `${start + 1}–${Math.min(start + pageSize, matches.length)} / ${matches.length}`;
  }

  search.addEventListener('input', () => { file.spendingQuery = search.value; file.spendingPage = 0; draw(); });
  previous.addEventListener('click', () => { file.spendingPage -= 1; draw(); });
  next.addEventListener('click', () => { file.spendingPage += 1; draw(); });
  addPurchases.addEventListener('click', () => {
    for (const item of matchingPurchases) file.selectedSpending.add(item.key);
    changed(search.id);
  });
  clear.addEventListener('click', () => { file.selectedSpending.clear(); changed(search.id); });
  draw();
}
