import { exportBackup, getLedger, restoreBackup, unlockStorage, updateLedger, vaultExists } from './storage.js';
import { maxBackupSize } from './vault.js';
import { undoLastImport } from './imports.js';
import { downloadText } from './export.js';
import { depositSpendingType } from './deposit-spending.js';

export async function installStorageControls({ t, defaultAccounts, demoObservations, onUnlock, onChange }) {
  const $ = id => document.getElementById(id);
  const gate = $('unlock-dialog');
  const password = $('vault-passphrase');
  const confirmation = $('confirm-passphrase');
  const storage = $('storage-dialog');
  const storageError = $('storage-error');
  let exists;
  gate.addEventListener('cancel', event => event.preventDefault());
  $('unlock-title').textContent = t('storage');
  $('vault-location').textContent = location.origin;
  gate.showModal();
  try {
    exists = await vaultExists();
  } catch {
    $('unlock-error').textContent = t('storageError');
    $('unlock-submit').disabled = true;
    return;
  }
  function renderGate() {
    const title = t(exists ? 'unlock' : 'createVault');
    $('unlock-title').textContent = title;
    $('unlock-help').textContent = t(exists ? 'unlockHelp' : 'createVaultHelp');
    $('unlock-submit').textContent = title;
    $('confirm-passphrase-row').hidden = exists;
    $('demo-row').hidden = exists;
    $('load-demo').disabled = exists;
    confirmation.required = !exists;
    password.minLength = exists ? 1 : 12;
    password.autocomplete = exists ? 'current-password' : 'new-password';
  }
  renderGate();
  password.focus();
  $('language').addEventListener('change', renderGate);
  $('unlock-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('unlock-submit');
    if (button.disabled) return;
    if (!exists && password.value !== confirmation.value) {
      $('unlock-error').textContent = t('passphraseMismatch');
      return;
    }
    button.disabled = true;
    try {
      await unlockStorage(password.value, { defaultAccounts, demoObservations: $('load-demo').checked ? demoObservations : [] });
      onUnlock();
      $('unlock-form').reset();
      gate.close();
    } catch {
      $('unlock-error').textContent = t(exists ? 'unlockError' : 'storageError');
    } finally {
      button.disabled = false;
    }
  });
  function history() {
    const { imports: entries, accounts, transactions } = getLedger();
    const names = new Map(accounts.map(account => [account.id, account.name]));
    const counts = new Map();
    for (const row of transactions) counts.set(row.importId, (counts.get(row.importId) ?? 0) + 1);
    $('undo-import').disabled = !entries.length;
    $('import-history').replaceChildren(...entries.slice(-20).reverse().map(entry => {
      const item = document.createElement('li');
      item.textContent = `${entry.date.slice(0, 10)} · ${entry.files.length} ${t('files')} · ${entry.changes.length} ${t('observations')}`;
      if (counts.has(entry.id)) item.append(` · ${counts.get(entry.id)} ${t('cardTransactions')}`);
      const sources = document.createElement('ul');
      for (const file of entry.files) {
        const source = document.createElement('li');
        source.textContent = `${names.get(file.accountId)} · ${file.start} — ${file.end}`;
        if (file.kind === depositSpendingType) source.append(` · ${t('depositSpendingMode')}`);
        sources.append(source);
      }
      item.append(sources);
      return item;
    }));
  }
  $('storage-button').addEventListener('click', () => {
    $('restore-form').reset();
    storageError.textContent = '';
    history();
    storage.showModal();
  });
  $('lock-button').addEventListener('click', () => location.reload());
  $('backup-button').addEventListener('click', async () => {
    try {
      downloadText('ledger.ledger-backup', await exportBackup(), 'application/json');
    } catch {
      storageError.textContent = t('storageError');
    }
  });
  $('restore-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('restore-submit');
    if (button.disabled || $('undo-import').dataset.busy) return;
    const file = $('backup-file').files[0];
    const passphrase = $('backup-passphrase');
    if (!file || file.size > maxBackupSize || !passphrase.value || !$('confirm-restore').checked) {
      storageError.textContent = t('restoreRequired');
      return;
    }
    button.disabled = true;
    try {
      await restoreBackup(JSON.parse(await file.text()), passphrase.value);
      $('restore-form').reset();
      storage.close();
      onChange();
    } catch {
      storageError.textContent = t('restoreError');
    } finally {
      button.disabled = false;
      passphrase.value = '';
    }
  });
  $('undo-import').addEventListener('click', async () => {
    const button = $('undo-import');
    if ($('restore-submit').disabled || button.dataset.busy) return;
    button.dataset.busy = 'true';
    button.disabled = true;
    storageError.textContent = '';
    try {
      await updateLedger(undoLastImport);
      onChange();
    } catch (error) {
      storageError.textContent = t(error.message === 'undoConflict' ? 'undoConflict' : 'storageError');
    } finally {
      delete button.dataset.busy;
      history();
    }
  });
}
