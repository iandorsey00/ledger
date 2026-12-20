import { createVaultKey, openVault, sealVault, validateVault } from './vault.js';

const dbName = 'kakei-ledger';
const accountStore = 'accounts';
const balanceStore = 'account-observations';
const legacyStore = 'observations';
const vaultStore = 'vault';
let database;
let session;
let state;
let revision;
let writes = Promise.resolve();

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 3);
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(accountStore)) db.createObjectStore(accountStore, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(balanceStore)) db.createObjectStore(balanceStore, { keyPath: ['accountId', 'date'] });
      db.createObjectStore(vaultStore);
      if (oldVersion === 1 && db.objectStoreNames.contains(legacyStore)) {
        const target = request.transaction.objectStore(balanceStore);
        request.transaction.objectStore(legacyStore).openCursor().onsuccess = ({ target: cursorRequest }) => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          target.put({ ...cursor.value, accountId: 'checking' });
          cursor.continue();
        };
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Ledger tabs and reload'));
  });
  return database;
}

async function getStoredEnvelope() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(vaultStore).objectStore(vaultStore).get('current');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function vaultExists() {
  return Boolean(await getStoredEnvelope());
}

async function persist(envelope, expectedRevision, removeLegacy = false) {
  const db = await openDatabase();
  const stores = removeLegacy ? [...db.objectStoreNames] : [vaultStore];
  const nextRevision = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, 'readwrite');
    const store = transaction.objectStore(vaultStore);
    const request = store.get('current');
    request.onsuccess = () => {
      if (request.result?.revision !== expectedRevision) {
        transaction.abort();
        return;
      }
      store.put({ revision: nextRevision, envelope }, 'current');
      if (removeLegacy) for (const name of stores) if (name !== vaultStore) transaction.objectStore(name).clear();
    };
    transaction.oncomplete = () => resolve(nextRevision);
    transaction.onabort = () => reject(transaction.error || new Error('Ledger changed in another tab. Reload and unlock it again.'));
  });
}

async function legacySnapshot(defaultAccounts, demoObservations) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([accountStore, balanceStore]);
    const accounts = transaction.objectStore(accountStore).getAll();
    const observations = transaction.objectStore(balanceStore).getAll();
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => {
      const fresh = !accounts.result.length && !observations.result.length;
      resolve({
        version: 2, accounts: accounts.result.length ? accounts.result : defaultAccounts,
        observations: fresh ? demoObservations : observations.result, imports: [], mappings: [], transactions: []
      });
    };
  });
}

export async function unlockStorage(passphrase, { defaultAccounts, demoObservations } = {}) {
  const stored = await getStoredEnvelope();
  if (stored) {
    ({ session, state } = await openVault(stored.envelope, passphrase));
    revision = stored.revision;
    return;
  }
  if (passphrase.length < 12) throw new Error('Use a longer passphrase');
  const snapshot = validateVault(await legacySnapshot(defaultAccounts, demoObservations));
  const nextSession = await createVaultKey(passphrase);
  const envelope = await sealVault(snapshot, nextSession);
  revision = await persist(envelope, undefined, true);
  session = nextSession;
  state = snapshot;
}

export function getLedger() {
  if (!state) throw new Error('Ledger is locked');
  return structuredClone(state);
}

export function updateLedger(update) {
  const nextWrite = writes.then(async () => {
    const next = getLedger();
    if (update(next) === false) return;
    validateVault(next);
    revision = await persist(await sealVault(next, session), revision);
    state = next;
  });
  writes = nextWrite.catch(() => {});
  return nextWrite;
}

export async function exportBackup() {
  await writes;
  const current = await getStoredEnvelope();
  if (current?.revision !== revision || !session) throw new Error('Reload and unlock Ledger again');
  return JSON.stringify(current.envelope);
}

export function restoreBackup(envelope, passphrase) {
  const nextWrite = writes.then(async () => {
    getLedger();
    const restored = await openVault(envelope, passphrase);
    const { format, version, salt, nonce, ciphertext } = envelope;
    revision = await persist({ format, version, salt, nonce, ciphertext }, revision);
    state = restored.state;
    session = restored.session;
  });
  writes = nextWrite.catch(() => {});
  return nextWrite;
}

export const saveAccounts = items => updateLedger(data => {
  const accounts = new Map(data.accounts.map(item => [item.id, item]));
  for (const item of items) accounts.set(item.id, item);
  data.accounts = [...accounts.values()];
});
export const saveObservations = items => updateLedger(data => {
  const observations = new Map(data.observations.map(item => [JSON.stringify([item.accountId, item.date]), item]));
  for (const item of items) observations.set(JSON.stringify([item.accountId, item.date]), item);
  data.observations = [...observations.values()];
});
export const clearObservations = accountId => updateLedger(data => {
  data.observations = accountId ? data.observations.filter(item => item.accountId !== accountId) : [];
  data.transactions = accountId ? data.transactions.filter(item => item.accountId !== accountId) : [];
  if (data.categoryRules) data.categoryRules = accountId ? data.categoryRules.filter(rule => rule.accountId !== accountId) : [];
  data.imports = data.imports.flatMap(entry => {
    const files = accountId ? entry.files.filter(file => file.accountId !== accountId) : [];
    if (!files.length) return [];
    const filtered = { ...entry, files, changes: entry.changes.filter(change => change.after.accountId !== accountId) };
    if (entry.identified) filtered.identified = entry.identified.filter(row => row.accountId !== accountId);
    return [filtered];
  });
});
