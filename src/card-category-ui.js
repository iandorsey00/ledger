import { spendingCategories } from './card-categories.js';
import { cardCategoryGroups, categorizeCardGroup, saveCategoryRule } from './card-category-groups.js';
import { getLedger, updateLedger } from './storage.js';

const $ = id => document.getElementById(id);
const pageSize = 25;

export function installCategoryGroups({ t, money, onChange }) {
  const dialog = $('category-groups-dialog');
  const status = $('category-groups-status');
  let context;
  let limit = pageSize;
  let saving = false;

  function categorySelect(name, current = '') {
    const select = document.createElement('select');
    select.setAttribute('aria-label', `${t('spendingCategory')} · ${name}`);
    if (!current) select.add(new Option(t('choose'), ''));
    for (const option of spendingCategories) {
      if (option !== 'uncategorized') select.add(new Option(t(option), option));
    }
    select.value = current;
    select.disabled = saving;
    return select;
  }

  function button(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'secondary';
    control.textContent = t(label);
    control.disabled = saving;
    control.addEventListener('click', action);
    return control;
  }

  async function save(mutate, feedback, refreshReport = false) {
    if (saving) return;
    saving = true;
    status.textContent = '';
    $('category-groups-error').textContent = '';
    render();
    let result;
    try {
      await updateLedger(state => {
        result = mutate(state);
        return result !== 0;
      });
      if (refreshReport && result) onChange();
      status.textContent = feedback(result);
    } catch {
      $('category-groups-error').textContent = t('storageError');
    } finally {
      saving = false;
      render();
      status.focus();
    }
  }

  function render() {
    const ledger = getLedger();
    const { accounts, range } = context;
    const rows = ledger.transactions.filter(row => accounts.has(row.accountId) && row.date >= range.startDate && row.date <= range.endDate);
    const groups = cardCategoryGroups(rows, $('category-group-field').value);
    $('category-group-field').disabled = saving;
    $('remember-category-groups').disabled = saving;
    $('close-category-groups').disabled = saving;
    $('category-groups-list').replaceChildren(...groups.slice(0, limit).map(group => {
      const item = document.createElement('li');
      const info = document.createElement('div');
      const title = document.createElement('strong');
      const detail = document.createElement('p');
      title.textContent = group.name;
      detail.className = 'muted';
      detail.textContent = `${accounts.get(group.accountId)} · ${group.ids.length} · ${money(group.net)}`;
      info.append(title, detail);
      const select = categorySelect(group.name);
      const apply = button('applyCategoryGroup', () => {
        const category = select.value;
        const remember = $('remember-category-groups').checked;
        return save(state => categorizeCardGroup(state, group, category, remember),
          count => count ? t('cardRecheckResult').replaceAll('{count}', count) : t('noCategoriesRefreshed'), true);
      });
      apply.disabled = true;
      select.addEventListener('change', () => { apply.disabled = !select.value || saving; });
      const actions = document.createElement('div');
      actions.className = 'category-group-actions';
      actions.append(select, apply);
      item.append(info, actions);
      return item;
    }));
    $('category-groups-empty').hidden = Boolean(groups.length);
    $('category-groups-more').hidden = groups.length <= limit;
    $('category-groups-more').disabled = saving;

    const rules = (ledger.categoryRules ?? []).filter(rule => accounts.has(rule.accountId));
    $('remembered-category-rules').hidden = !rules.length;
    $('category-rules-list').replaceChildren(...rules.map(rule => {
      const item = document.createElement('li');
      const info = document.createElement('div');
      const name = document.createElement('strong');
      const detail = document.createElement('p');
      name.textContent = rule.name;
      detail.className = 'muted';
      detail.textContent = `${accounts.get(rule.accountId)} · ${t(rule.field === 'merchant' ? 'groupByMerchant' : 'groupByIssuerCategory')}`;
      info.append(name, detail);
      const select = categorySelect(rule.name, rule.category);
      select.addEventListener('change', () => {
        const category = select.value;
        return save(state => saveCategoryRule(state, rule, category), () => t('saved'));
      });
      const remove = button('removeCategoryRule', () => save(state => saveCategoryRule(state, rule, ''), () => t('categoryRuleRemoved')));
      const actions = document.createElement('div');
      actions.className = 'category-group-actions';
      actions.append(select, remove);
      item.append(info, actions);
      return item;
    }));
  }

  $('category-group-field').addEventListener('change', () => { limit = pageSize; render(); });
  $('category-groups-more').addEventListener('click', () => { limit += pageSize; render(); });
  $('close-category-groups').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    context = null;
    $('category-groups-list').replaceChildren();
    $('category-rules-list').replaceChildren();
  });

  return (accounts, range) => {
    context = { accounts, range };
    limit = pageSize;
    $('category-group-field').value = 'merchant';
    $('remember-category-groups').checked = false;
    $('remembered-category-rules').open = false;
    $('category-groups-error').textContent = '';
    status.textContent = '';
    render();
    dialog.showModal();
  };
}
