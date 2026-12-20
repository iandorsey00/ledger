import { financialSnapshot } from './adviser.js';
import { spendingCategories, summarizeCardSpending, transactionKinds, validCardKind } from './cards.js';
import { assignCardCategories, isSpending, normalizeCategoryText, recheckCardTransaction } from './card-categories.js';
import { buildCategoryLookup } from './card-category-groups.js';
import { installCategoryGroups } from './card-category-ui.js';
import { installCardCategoryPicker } from './card-category-picker.js';
import { installSpendingCharts, spendingCategoryColor } from './card-spending-charts.js';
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
  let filtered = [];
  let visible = [];
  let names = new Map();
  let creditIds = new Set();
  let periodKey;
  let selectedRange;
  let page = 0;
  let saving = false;
  let sortField = 'date';
  let sortAscending = false;
  const selected = new Set();
  const search = $('card-transaction-search');
  const filter = $('card-category-filter');
  const sortButtons = $('card-table').querySelectorAll('[data-transaction-sort]');
  const chooseCategory = installCardCategoryPicker({ t, async apply(ids, category) {
    let changed = 0;
    await updateLedger(state => {
      changed = assignCardCategories(state.transactions, ids, category);
      return changed > 0;
    });
    for (const id of ids) selected.delete(id);
    if (changed) onChange();
    else syncSelection();
    $('card-recheck-status').textContent = changed ? t('cardRecheckResult').replaceAll('{count}', changed) : t('noBulkCategoryChanges');
  } });
  const showCategoryGroups = installCategoryGroups({ t, money, onChange });
  const drawSpendingCharts = installSpendingCharts({ t, money, chooseCategory: activateCategoryFilter });
  $('open-category-groups').addEventListener('click', () => showCategoryGroups(names, selectedRange));

  function syncSelection() {
    const pageRows = visible.filter(row => isSpending(row.kind));
    const pageSelected = pageRows.filter(row => selected.has(row.id)).length;
    const pageToggle = $('card-select-page');
    pageToggle.checked = Boolean(pageRows.length && pageSelected === pageRows.length);
    pageToggle.indeterminate = pageSelected > 0 && pageSelected < pageRows.length;
    pageToggle.disabled = saving || !pageRows.length;
    for (const input of $('card-rows').querySelectorAll('[data-transaction-id]')) {
      input.checked = selected.has(input.dataset.transactionId);
      input.closest('tr').classList.toggle('transaction-selected', input.checked);
    }
    const matches = filtered.filter(row => isSpending(row.kind)).length;
    $('card-bulk-controls').hidden = !matches;
    $('card-select-matches').textContent = t(matches === 1 ? 'cardSelectMatch' : 'cardSelectMatches').replaceAll('{count}', matches);
    $('card-select-matches').disabled = saving || !matches || matches === selected.size;
    $('card-clear-selection').disabled = saving || !selected.size;
    $('card-bulk-category').disabled = saving || !selected.size;
    $('card-selection-count').textContent = t('cardSelectionCount').replaceAll('{count}', selected.size);
  }

  function renderRows(focusId) {
    const terms = normalizeCategoryText(search.value).split(' ').filter(Boolean);
    filtered = rows.filter(row => {
      if (filter.value === 'needsReview' && row.kind !== 'needsReview') return false;
      if (filter.value !== 'all' && filter.value !== 'needsReview' && (!isSpending(row.kind) || row.category !== filter.value)) return false;
      if (!terms.length) return true;
      const searchable = normalizeCategoryText(`${row.description} ${row.sourceCategory ?? ''} ${names.get(row.accountId)}`);
      return terms.every(term => searchable.includes(term));
    });
    if (selected.size) {
      const eligible = new Set(filtered.filter(row => isSpending(row.kind)).map(row => row.id));
      for (const id of selected) if (!eligible.has(id)) selected.delete(id);
    }
    const sortDirection = sortAscending ? 1 : -1;
    if (sortField === 'description') {
      const collator = new Intl.Collator(document.documentElement.lang, { numeric: true, sensitivity: 'base' });
      filtered.sort((a, b) => sortDirection * collator.compare(a.description, b.description));
    } else if (sortField === 'amount') {
      filtered.sort((a, b) => sortDirection * (a.amount - b.amount));
    } else if (sortAscending) {
      filtered.sort((a, b) => a.date.localeCompare(b.date));
    }
    page = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
    const start = page * pageSize;
    visible = filtered.slice(start, start + pageSize);
    const fragment = document.createDocumentFragment();
    function kindSelect(row, label) {
      const node = document.createElement('select');
      node.id = `${row.id}-kind`;
      node.setAttribute('aria-label', `${t(label)} · ${row.date} · ${row.description || money(row.amount / 100)}`);
      for (const option of transactionKinds.filter(value => validCardKind(value, row.amount))) node.add(new Option(t(option), option));
      node.value = row.kind;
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
            if (record.kind === value) return false;
            record.kind = value;
            if (value === 'cardFee') record.category = 'fees';
            if (value === 'cardInterest') record.category = 'interest';
            record.edited = true;
            return true;
          });
          selected.delete(row.id);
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

    for (const row of visible) {
      const tr = document.createElement('tr');
      const allowed = isSpending(row.kind);
      const pick = document.createElement('input');
      pick.type = 'checkbox';
      pick.dataset.transactionId = row.id;
      pick.disabled = saving || !allowed;
      pick.setAttribute('aria-label', `${t('cardSelectTransaction')} · ${row.date} · ${row.description || money(row.amount / 100)}`);
      pick.addEventListener('change', () => {
        if (pick.checked) selected.add(row.id);
        else selected.delete(row.id);
        syncSelection();
      });
      let category = '—';
      if (allowed) {
        category = document.createElement('button');
        category.id = `${row.id}-category`;
        category.type = 'button';
        category.className = 'card-category-chip';
        category.dataset.uncategorized = String(row.category === 'uncategorized');
        category.textContent = t(row.category);
        category.setAttribute('aria-label', `${t('spendingCategory')} · ${t(row.category)} · ${row.description || row.date}`);
        category.disabled = saving;
        category.addEventListener('click', () => chooseCategory([row], category.id, row.category));
      }
      const kind = creditIds.has(row.accountId) ? kindSelect(row, 'transactionKind') : t(row.kind);
      const values = [pick, row.date, names.get(row.accountId), row.description || '—', money(row.amount / 100), kind, category];
      values.forEach((value, index) => {
        const cell = tr.insertCell();
        if (index === 0) cell.className = 'table-check';
        if (index === 4) cell.className = 'number-cell';
        cell.append(value);
      });
      fragment.append(tr);
    }
    $('card-rows').replaceChildren(fragment);
    $('card-table').hidden = !filtered.length;
    $('card-no-rows').hidden = Boolean(filtered.length);
    $('card-no-rows').textContent = t(terms.length || filter.value !== 'all' ? 'noMatchingCardTransactions' : 'noCardTransactions');
    $('recheck-card-categories').disabled = saving || !rows.some(row => !row.edited);
    $('card-pagination').hidden = filtered.length <= pageSize;
    $('card-previous').disabled = !start || saving;
    $('card-next').disabled = start + pageSize >= filtered.length || saving;
    $('card-page').textContent = `${start + 1}–${Math.min(start + pageSize, filtered.length)} / ${filtered.length}`;
    for (const button of $('card-panel').querySelectorAll('button[data-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.category === filter.value));
    }
    syncSelection();
    if (focusId) $(focusId)?.focus();
  }

  function resetSelectionForFilter() {
    selected.clear();
    page = 0;
    $('card-recheck-status').textContent = '';
    renderRows();
  }
  function activateCategoryFilter(category) {
    filter.value = filter.value === category ? 'all' : category;
    resetSelectionForFilter();
    filter.focus();
  }
  search.addEventListener('input', resetSelectionForFilter);
  filter.addEventListener('change', resetSelectionForFilter);
  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      const field = button.dataset.transactionSort;
      sortAscending = field === sortField ? !sortAscending : field === 'description';
      sortField = field;
      for (const control of sortButtons) {
        const heading = control.closest('th');
        const indicator = control.querySelector('.sort-indicator');
        if (control === button) {
          heading.setAttribute('aria-sort', sortAscending ? 'ascending' : 'descending');
          indicator.textContent = sortAscending ? '↑' : '↓';
        } else {
          heading.removeAttribute('aria-sort');
          indicator.textContent = '↕';
        }
      }
      page = 0;
      renderRows();
    });
  }
  $('card-select-page').addEventListener('change', event => {
    for (const row of visible.filter(row => isSpending(row.kind))) {
      if (event.target.checked) selected.add(row.id);
      else selected.delete(row.id);
    }
    syncSelection();
  });
  $('card-select-matches').addEventListener('click', () => {
    for (const row of filtered.filter(row => isSpending(row.kind))) selected.add(row.id);
    syncSelection();
  });
  $('card-clear-selection').addEventListener('click', () => { selected.clear(); syncSelection(); });
  $('card-bulk-category').addEventListener('click', () => chooseCategory(filtered.filter(row => selected.has(row.id)), 'card-bulk-category'));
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
    const active = new Set(transactions.map(row => row.accountId));
    const selectedAccounts = accounts.filter(account => {
      if (selection === 'spending') return account.type === 'credit' || active.has(account.id);
      if (selection === 'cards') return account.type === 'credit';
      return account.id === selection && (account.type === 'credit' || active.has(account.id));
    });
    $('card-panel').hidden = !selectedAccounts.length;
    if (!selectedAccounts.length) {
      periodKey = undefined;
      selected.clear();
      return;
    }
    selectedRange = range;
    names = new Map(selectedAccounts.map(account => [account.id, accountName(account)]));
    creditIds = new Set(selectedAccounts.filter(account => account.type === 'credit').map(account => account.id));
    const accountSpending = selection === 'spending' || selectedAccounts.some(account => account.type !== 'credit');
    const heading = selection === 'spending' ? 'allSpending' : accountSpending ? 'depositSpendingTitle' : 'cardSpending';
    $('card-spending-heading').textContent = t(heading);
    $('recover-card-categories').hidden = accountSpending;
    rows = transactions.filter(row => names.has(row.accountId) && row.date >= range.startDate && row.date <= range.endDate)
      .sort((a, b) => b.date.localeCompare(a.date));
    const key = JSON.stringify([selection, range.startDate, range.endDate]);
    if (periodKey !== key) {
      periodKey = key;
      page = 0;
      selected.clear();
      $('card-error').textContent = '';
      $('card-recheck-status').textContent = '';
    }
    const summary = summarizeCardSpending(rows);
    const currentFilter = filter.value || 'all';
    const categories = spendingCategories.filter(category => category !== 'uncategorized')
      .sort((a, b) => t(a).localeCompare(t(b)));
    filter.replaceChildren(new Option(t('allCardCategories'), 'all'), new Option(t('uncategorized'), 'uncategorized'),
      new Option(t('needsReview'), 'needsReview'), ...categories.map(category => new Option(t(category), category)));
    filter.value = currentFilter;
    $('card-net').textContent = rows.length ? money(summary.netSpending) : '—';
    $('card-net').classList.toggle('positive', summary.netSpending > 0);
    $('card-net').classList.toggle('negative', summary.netSpending < 0);
    $('card-refunds').textContent = rows.length ? money(summary.refunds) : '—';
    $('card-payments').textContent = rows.length ? money(summary.payments) : '—';
    $('card-credits').textContent = rows.length ? money(summary.statementCredits) : '—';
    $('card-review-count').textContent = String(summary.reviewCount);
    const spending = drawSpendingCharts(rows, range, names, { heading, accountSpending });
    const { report } = spending;
    const averages = new Map(report.categoryAverages.map(({ key, average }) => [key, average]));
    const showAverages = Boolean(averages.size);
    const categoryList = $('card-categories');
    categoryList.classList.toggle('category-totals-with-averages', showAverages);
    $('card-category-amount-headings').hidden = !showAverages;
    const basis = $('card-category-average-basis');
    basis.hidden = !showAverages;
    basis.textContent = showAverages ? t('spendingCategoryAverageBasis').replaceAll('{months}', report.recordedMonths) : '';
    categoryList.replaceChildren(...summary.categories.map(({ category, amount }) => {
      const item = document.createElement('li');
      const action = document.createElement('button');
      const name = document.createElement('span');
      const total = document.createElement('strong');
      action.type = 'button';
      action.dataset.category = category;
      action.style.setProperty('--category-color', spendingCategoryColor(category));
      action.setAttribute('aria-controls', 'card-rows');
      action.addEventListener('click', () => activateCategoryFilter(category));
      name.textContent = t(category);
      total.textContent = money(amount);
      action.append(name, total);
      if (showAverages) {
        const average = averages.get(category);
        const value = document.createElement('strong');
        value.textContent = money(average);
        action.setAttribute('aria-label', `${t(category)} · ${t('spendingPeriodTotal')} ${money(amount)} · ${t('spendingCategoryAverageColumn')} ${money(average)}`);
        action.append(value);
      }
      item.append(action);
      return item;
    }));
    $('card-categories-group').hidden = !summary.categories.length;
    renderRows();
    return report.recordedMonths ? spending : null;
  };
}
