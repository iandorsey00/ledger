import { financialSnapshot } from './adviser.js';
import { spendingCategories, summarizeCardSpending, transactionKinds, validCardKind } from './cards.js';
import { isSpending, recheckCardTransaction } from './card-categories.js';
import { buildCategoryLookup } from './card-category-groups.js';
import { installCategoryGroups } from './card-category-ui.js';
import { validDate } from './domain.js';
import { downloadText } from './export.js';
import { getLedger, updateLedger } from './storage.js';

const $ = id => document.getElementById(id);
const contextKeys = ['monthly_take_home_income', 'monthly_non_card_essentials', 'monthly_savings_goal'];
const pageSize = 30;

export function installFinancialExport(t) {
  const dialog = $('adviser-dialog');
  const form = $('adviser-form');
  const preview = $('adviser-preview');
  let ledger;

  function renderPreview() {
    const startDate = $('adviser-start').value;
    const endDate = $('adviser-end').value;
    const datesValid = validDate(startDate) && validDate(endDate) && startDate <= endDate;
    $('adviser-error').textContent = datesValid ? '' : t('invalidRange');
    const context = {};
    for (const key of contextKeys) {
      const input = $(key);
      if (input.value && input.validity.valid) context[key] = Number(input.value);
    }
    $('adviser-download').disabled = !datesValid || !form.checkValidity();
    preview.value = $('adviser-download').disabled ? '' : JSON.stringify(financialSnapshot(ledger, { startDate, endDate }, {
      exact: $('adviser-exact').checked, details: $('adviser-details').checked, context
    }), null, 2);
  }

  $('adviser-button').addEventListener('click', () => {
    ledger = getLedger();
    const dates = [...ledger.observations.map(row => row.date), ...ledger.transactions.map(row => row.date)].sort();
    const today = new Date().toISOString().slice(0, 10);
    form.reset();
    $('adviser-start').value = dates[0] ?? today;
    $('adviser-end').value = dates.at(-1) ?? today;
    renderPreview();
    dialog.showModal();
  });
  form.addEventListener('input', renderPreview);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (preview.value) downloadText('ledger-financial-snapshot.json', preview.value, 'application/json');
  });
  dialog.addEventListener('close', () => {
    form.reset();
    preview.value = '';
    ledger = null;
  });
}

export function installCardSpending({ t, accountName, money, onChange }) {
  let rows = [];
  let names = new Map();
  let periodKey;
  let selectedRange;
  let page = 0;
  let saving = false;
  const showCategoryGroups = installCategoryGroups({ t, money, onChange });
  $('open-category-groups').addEventListener('click', () => showCategoryGroups(names, selectedRange));

  function renderRows(focusId) {
    const reviewOnly = $('review-only').checked;
    const uncategorizedOnly = $('uncategorized-only').checked;
    const filtered = reviewOnly ? rows.filter(row => row.kind === 'needsReview')
      : uncategorizedOnly ? rows.filter(row => isSpending(row.kind) && row.category === 'uncategorized') : rows;
    page = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
    const start = page * pageSize;
    const fragment = document.createDocumentFragment();
    function select(row, field, options, label) {
      const node = document.createElement('select');
      node.id = `${row.id}-${field}`;
      node.setAttribute('aria-label', `${t(label)} · ${row.date} · ${row.description || money(row.amount / 100)}`);
      for (const option of options) node.add(new Option(t(option), option));
      node.value = row[field];
      node.disabled = saving;
      node.addEventListener('change', async () => {
        if (saving) return;
        const value = node.value;
        saving = true;
        $('card-error').textContent = '';
        renderRows();
        try {
          await updateLedger(state => {
            const record = state.transactions.find(item => item.id === row.id);
            if (!record) throw new Error('Missing transaction');
            if (record[field] === value) return false;
            record[field] = value;
            if (field === 'kind' && value === 'cardFee') record.category = 'fees';
            if (field === 'kind' && value === 'cardInterest') record.category = 'interest';
            record.edited = true;
            return true;
          });
          onChange();
        } catch {
          $('card-error').textContent = t('storageError');
        } finally {
          saving = false;
          renderRows(node.id);
        }
      });
      return node;
    }

    for (const row of filtered.slice(start, start + pageSize)) {
      const tr = document.createElement('tr');
      const kind = select(row, 'kind', transactionKinds.filter(value => validCardKind(value, row.amount)), 'transactionKind');
      const category = select(row, 'category', spendingCategories, 'spendingCategory');
      category.disabled ||= !isSpending(row.kind);
      const values = [row.date, names.get(row.accountId), row.description || '—', money(row.amount / 100), kind, category];
      values.forEach((value, index) => {
        const cell = tr.insertCell();
        if (index === 3) cell.className = 'number-cell';
        cell.append(value);
      });
      fragment.append(tr);
    }
    $('card-rows').replaceChildren(fragment);
    $('card-table').hidden = !filtered.length;
    $('card-no-rows').hidden = Boolean(filtered.length);
    $('card-no-rows').textContent = t(reviewOnly ? 'cardNoReview' : uncategorizedOnly ? 'cardNoUncategorized' : 'noCardTransactions');
    $('recheck-card-categories').disabled = saving || !rows.some(row => !row.edited);
    $('card-pagination').hidden = filtered.length <= pageSize;
    $('card-previous').disabled = !start || saving;
    $('card-next').disabled = start + pageSize >= filtered.length || saving;
    $('card-page').textContent = `${start + 1}–${Math.min(start + pageSize, filtered.length)} / ${filtered.length}`;
    if (focusId) $(focusId)?.focus();
  }

  for (const [id, other] of [['review-only', 'uncategorized-only'], ['uncategorized-only', 'review-only']]) {
    $(id).addEventListener('change', () => {
      if ($(id).checked) $(other).checked = false;
      page = 0;
      renderRows();
    });
  }
  $('card-previous').addEventListener('click', () => { page -= 1; renderRows(); });
  $('card-next').addEventListener('click', () => { page += 1; renderRows(); });
  $('recheck-card-categories').addEventListener('click', async () => {
    if (saving) return;
    const ids = new Set(rows.map(row => row.id));
    saving = true;
    let changed = 0;
    $('card-error').textContent = '';
    $('card-recheck-status').textContent = '';
    renderRows();
    try {
      await updateLedger(state => {
        const rememberedCategory = buildCategoryLookup(state.categoryRules);
        state.transactions = state.transactions.map(row => {
          if (!ids.has(row.id)) return row;
          const next = recheckCardTransaction(row, {}, rememberedCategory);
          if (next !== row) changed += 1;
          return next;
        });
        return changed > 0;
      });
      if (changed) onChange();
      $('card-recheck-status').textContent = changed ? t('cardRecheckResult').replaceAll('{count}', changed) : t('noCategoriesRefreshed');
    } catch {
      $('card-error').textContent = t('storageError');
    } finally {
      saving = false;
      renderRows('recheck-card-categories');
    }
  });

  return (accounts, transactions, range, selection) => {
    const cards = accounts.filter(account => account.type === 'credit' && (selection === 'cards' || account.id === selection));
    $('card-panel').hidden = !cards.length;
    if (!cards.length) return;
    selectedRange = range;
    names = new Map(cards.map(account => [account.id, accountName(account)]));
    rows = transactions.filter(row => names.has(row.accountId) && row.date >= range.startDate && row.date <= range.endDate)
      .sort((a, b) => b.date.localeCompare(a.date));
    const key = JSON.stringify([selection, range.startDate, range.endDate]);
    if (periodKey !== key) {
      periodKey = key;
      page = 0;
      $('card-error').textContent = '';
      $('card-recheck-status').textContent = '';
    }
    const summary = summarizeCardSpending(rows);
    $('card-net').textContent = rows.length ? money(summary.netSpending) : '—';
    $('card-refunds').textContent = rows.length ? money(summary.refunds) : '—';
    $('card-payments').textContent = rows.length ? money(summary.payments) : '—';
    $('card-credits').textContent = rows.length ? money(summary.statementCredits) : '—';
    $('card-review-count').textContent = String(summary.reviewCount);
    $('card-categories').replaceChildren(...summary.categories.map(({ category, amount }) => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      const total = document.createElement('strong');
      name.textContent = t(category);
      total.textContent = money(amount);
      item.append(name, total);
      return item;
    }));
    $('card-categories-group').hidden = !summary.categories.length;
    renderRows();
  };
}
