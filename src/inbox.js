import { maxStatementSize } from './csv.js';
import { cardColumnFields, indexCardTransactions } from './cards.js';
import { buildCategoryLookup } from './card-category-groups.js';
import { applyImport, matchedCardRows, previewImportFile, readStatement, sourceKey, StatementReadError, suggestCategoryRecovery } from './imports.js';
import { getLedger, updateLedger } from './storage.js';

export function installInbox({ t, accountName, onImport, selectedCard }) {
  const $ = id => document.getElementById(id);
  const dialog = $('import-dialog');
  const input = $('statement-files');
  const zone = $('drop-zone');
  const submit = $('import-submit');
  const confirmation = $('confirm-statement-balances');
  let files = [];
  let loading = false;
  let saving = false;
  let categoryRecovery = false;

  function addSelect(card, title, options, value, onChange) {
    const label = document.createElement('label');
    label.textContent = title;
    const select = document.createElement('select');
    for (const [key, display, disabled = false] of options) {
      const option = new Option(display, key);
      option.disabled = disabled;
      select.add(option);
    }
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));
    label.append(select);
    card.append(label);
    return select;
  }

  function checkbox(card, title, checked, onChange) {
    const label = document.createElement('label');
    label.className = 'check-row';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    label.append(input, document.createTextNode(title));
    card.append(label);
    return input;
  }

  function status(card, content) {
    const note = document.createElement('p');
    note.className = 'import-note';
    note.textContent = content;
    card.append(note);
  }

  function render(focusId) {
    const list = $('statement-list');
    list.replaceChildren();
    submit.textContent = t(categoryRecovery || (files.length && files.every(file => file.refreshCategories)) ? 'submitCategoryRefresh' : 'importFiles');
    submit.disabled = true;
    input.disabled = loading || saving;
    $('import-add-account').disabled = loading || saving;
    dialog.querySelectorAll('.close-dialog').forEach(button => { button.disabled = loading || saving; });
    if (!files.length) return;
    const ledger = getLedger();
    const rememberedCategory = buildCategoryLookup(ledger.categoryRules);
    const cardIndex = indexCardTransactions(ledger.transactions);
    const hashes = new Set(ledger.imports.flatMap(entry => entry.files.map(file => sourceKey(file.accountId, file.hash))));
    const storedBalances = new Map(ledger.observations.map(item => [JSON.stringify([item.accountId, item.date]), item.balance]));
    let ready = 0;
    let blocked = false;
    files.forEach((file, index) => {
      const card = document.createElement('fieldset');
      card.className = 'statement-card';
      const title = document.createElement('legend');
      title.textContent = file.name;
      card.append(title);
      list.append(card);
      const remove = document.createElement('button');
      remove.className = 'quiet';
      remove.type = 'button';
      remove.textContent = t('removeFile');
      remove.addEventListener('click', () => { files.splice(index, 1); render(); input.focus(); });
      card.append(remove);
      card.disabled = loading || saving;
      if (file.error) {
        blocked = true;
        status(card, t(file.error));
        return;
      }
      const hashKey = sourceKey(file.accountId, file.hash);
      const set = (property, value) => {
        file[property] = value;
        if (property === 'accountId' || property === 'cardMode') file.refreshCategories = categoryRecovery;
        if (file.refreshCategories && (property === 'accountId' || property === 'refreshCategories')) {
          Object.assign(file, suggestCategoryRecovery(file, ledger.transactions));
        }
        file.replace = false;
        confirmation.checked = false;
        render(`statement-${index}-${property}`);
      };
      const accounts = ledger.accounts.filter(account => !categoryRecovery || account.type === 'credit')
        .map(account => [account.id, accountName(account)]);
      const columns = file.parsed.headers.map(header => [header, header]);
      const placeholder = [['', t('choose')]];
      const addField = (property, title, options, { optional = false, hidePlaceholder = false } = {}) => {
        const first = optional ? [['', t('skipColumn')]] : placeholder;
        const control = addSelect(card, t(title), hidePlaceholder ? options : [...first, ...options], file[property], value => set(property, value));
        control.id = `statement-${index}-${property}`;
      };
      addField('accountId', 'account', accounts);
      const account = ledger.accounts.find(item => item.id === file.accountId);
      const credit = account?.type === 'credit';
      const cardTransactions = credit && file.cardMode !== 'balances';
      if (cardTransactions && !categoryRecovery) {
        const refresh = checkbox(card, t('refreshCategoriesFromFile'), file.refreshCategories, value => set('refreshCategories', value));
        refresh.id = `statement-${index}-refreshCategories`;
      }
      if (file.accountId && hashes.has(hashKey) && !file.refreshCategories) {
        status(card, t('duplicateFile'));
        return;
      }
      if (file.accountId && !file.refreshCategories) hashes.add(hashKey);
      const columnChoices = property => {
        const assigned = new Set(cardColumnFields.filter(field => field !== property && (!file.refreshCategories || field !== 'balance')).map(field => file[field]));
        return columns.map(([key, display]) => [key, display, key !== file[property] && assigned.has(key)]);
      };
      if (credit && !categoryRecovery) addField('cardMode', 'cardImportMode', [['transactions', t('cardTransactions')], ['balances', t('cardBalancesOnly')]], { hidePlaceholder: true });
      addField('date', 'dateColumn', cardTransactions ? columnChoices('date') : columns);
      if (cardTransactions) {
        addField('amount', 'amountColumn', columnChoices('amount'));
        addField('sign', 'cardAmountSign', [['positive', t('positiveCharges')], ['negative', t('negativeCharges')]]);
        addField('description', 'descriptionColumn', columnChoices('description'), { optional: true });
        addField('category', 'categoryColumn', columnChoices('category'), { optional: true });
        addField('transactionType', 'typeColumn', columnChoices('transactionType'), { optional: true });
        addField('transactionId', 'transactionIdColumn', columnChoices('transactionId'), { optional: true });
        if (!file.transactionId) status(card, t('cardDeduplicationHelp'));
      }
      if (!file.refreshCategories) {
        addField('balance', credit ? 'cardBalanceColumn' : 'balanceColumn', cardTransactions ? columnChoices('balance') : columns, { optional: cardTransactions });
        if (credit && file.balance) status(card, t('cardBalanceSignHelp'));
      }
      const preview = previewImportFile(file, account, rememberedCategory);
      if (preview.issue === 'dateFormatNeeded' || file.dateFormat) {
        addField('dateFormat', 'dateFormat', [['month', t('monthFirst')], ['day', t('dayFirst')]]);
      }
      if (preview.issue === 'orderNeeded' || file.order) {
        addField('order', 'rowOrder', [['ascending', t('oldestFirst')], ['descending', t('newestFirst')]]);
      }
      if (preview.issue) status(card, t(preview.issue));
      if (file.duplicateRows || preview.duplicates) status(card, `${t('duplicateRowsIgnored')} · ${(file.duplicateRows ?? 0) + (preview.duplicates ?? 0)}`);
      if (preview.transactions?.length) {
        const dates = preview.transactions.map(row => row.date).sort();
        status(card, `${preview.transactions.length} ${t('cardTransactions')} · ${dates[0]} — ${dates.at(-1)}`);
        if (file.refreshCategories) status(card, `${t('matchedCategoryRows')} · ${matchedCardRows(preview.transactions, file.accountId, cardIndex)}`);
        const sample = document.createElement('pre');
        sample.textContent = preview.transactions.slice(0, 4)
          .map(row => `${row.date}  ${(row.amount / 100).toFixed(2)}  ${t(row.kind)}`).join('\n');
        card.append(sample);
      }
      const rows = preview.observations ?? [];
      let conflict = false;
      if (rows.length) {
        const from = rows[0].date;
        const to = rows.at(-1).date;
        status(card, `${rows.length} ${t('observations')} · ${from} — ${to}`);
        if (preview.ignoredBlankBalances) status(card, `${t('blankBalancesIgnored')} · ${preview.ignoredBlankBalances}`);
        const sample = document.createElement('pre');
        sample.textContent = rows.slice(0, 4).map(row => `${row.date}  ${row.balance.toFixed(2)}`).join('\n');
        card.append(sample);
        const overlap = ledger.imports.some(entry => entry.files.some(item => item.accountId === file.accountId && item.start <= to && item.end >= from))
          || ledger.observations.some(item => item.accountId === file.accountId && item.date >= from && item.date <= to);
        if (overlap) status(card, t('overlap'));
        conflict = rows.some(row => {
          const recorded = storedBalances.get(JSON.stringify([file.accountId, row.date]));
          return recorded !== undefined && recorded !== row.balance;
        });
      }
      if (conflict) {
        status(card, t('balanceConflict'));
        status(card, rows.filter(row => {
          const recorded = storedBalances.get(JSON.stringify([file.accountId, row.date]));
          return recorded !== undefined && recorded !== row.balance;
        }).map(row => row.date).join(', '));
        checkbox(card, t('replaceDates'), file.replace, value => { file.replace = value; updateSubmit(); });
      }
      if (!file.refreshCategories) checkbox(card, t(file.identity ? 'rememberSource' : 'rememberColumns'), file.remember, value => { file.remember = value; updateSubmit(); });
      const canImport = () => file.accountId && !preview.issue && (!conflict || file.replace);
      if (canImport()) ready += 1;
      else blocked = true;
    });
    submit.disabled = saving || loading || !ready || blocked;
    if (!submit.disabled) updateSubmit();
    if (focusId) document.getElementById(focusId)?.focus();
  }

  function updateSubmit() {
    try {
      const result = applyImport(getLedger(), files, 'preview', new Date().toISOString());
      const changed = result.imported || result.refreshed;
      submit.disabled = !confirmation.checked || !changed || files.some(file => file.error);
      $('import-error').textContent = !changed && result.duplicates ? t(files.some(file => file.refreshCategories) ? 'noCategoriesRefreshed' : 'noNewImportRows') : '';
    } catch (error) {
      submit.disabled = true;
      if (['batchConflict', 'cardIdConflict'].includes(error.message)) $('import-error').textContent = t(error.message);
    }
  }

  async function addFiles(newFiles) {
    if (loading || saving) return;
    confirmation.checked = false;
    loading = true;
    const incoming = Array.from(newFiles);
    const overflow = incoming.length + files.length > 30;
    render();
    try {
      const { accounts, mappings, transactions } = getLedger();
      const cards = accounts.filter(account => account.type === 'credit');
      for (const file of incoming.slice(0, 30 - files.length)) {
        try {
          if (!/\.(csv|tsv)$/i.test(file.name)) throw new StatementReadError('statementFileType');
          if (file.size > maxStatementSize) throw new StatementReadError('statementFileSize');
          const statement = await readStatement(await file.arrayBuffer(), mappings);
          const rememberedCredit = cards.some(card => card.id === statement.accountId) ? statement.accountId : '';
          const accountId = categoryRecovery ? selectedCard() || rememberedCredit || (cards.length === 1 ? cards[0].id : '') : statement.accountId || selectedCard();
          const staged = { name: file.name, ...statement, accountId, refreshCategories: categoryRecovery };
          if (categoryRecovery) Object.assign(staged, suggestCategoryRecovery(staged, transactions));
          files.push(staged);
        } catch (error) {
          files.push({ name: file.name, error: error instanceof StatementReadError ? error.message : 'statementReadFailed' });
        }
      }
    } finally {
      loading = false;
      input.value = '';
      render();
      if (overflow) $('import-error').textContent = t('fileLimit');
    }
  }

  input.addEventListener('change', () => addFiles(input.files));
  confirmation.addEventListener('change', () => render());
  zone.addEventListener('dragover', event => event.preventDefault());
  zone.addEventListener('drop', event => { event.preventDefault(); addFiles(event.dataTransfer.files); });
  function openInbox(recovery = false) {
    categoryRecovery = recovery;
    files = [];
    input.value = '';
    confirmation.checked = false;
    $('import-error').textContent = '';
    $('category-recovery-help').hidden = !recovery;
    $('import-add-account').hidden = recovery;
    render();
    dialog.showModal();
  }
  $('import-button').addEventListener('click', () => openInbox());
  dialog.addEventListener('cancel', event => { if (saving || loading) event.preventDefault(); });
  function discardReview() {
    files = [];
    input.value = '';
    confirmation.checked = false;
    $('import-error').textContent = '';
    render();
  }
  dialog.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', discardReview));
  dialog.addEventListener('cancel', event => { if (!event.defaultPrevented) discardReview(); });
  $('import-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || loading || submit.disabled || files.some(file => file.error)) return;
    saving = true;
    render();
    try {
      await updateLedger(state => {
        const result = applyImport(state, files, crypto.randomUUID(), new Date().toISOString());
        return Boolean(result.imported || result.refreshed);
      });
      files = [];
      dialog.close();
      onImport();
    } catch (error) {
      const known = ['accountNeeded', 'mappingNeeded', 'orderNeeded', 'dateFormatNeeded', 'invalidRows', 'batchConflict', 'balanceConflict',
        'cardMappingNeeded', 'cardColumnConflict', 'cardSignNeeded', 'invalidCardRows', 'cardIdConflict'];
      $('import-error').textContent = t(known.includes(error.message) ? error.message : 'storageError');
    } finally {
      saving = false;
      render();
    }
  });
  return {
    render,
    openCategoryRecovery() { openInbox(true); },
    selectAccount(id) {
      const unresolved = files.filter(file => !file.error && !file.accountId);
      if (unresolved.length === 1) {
        unresolved[0].accountId = id;
        confirmation.checked = false;
      }
      render();
    }
  };
}
