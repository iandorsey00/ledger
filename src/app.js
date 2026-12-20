import { calculateReport, chartLabelIndices, chartTimeTicks, combineDepositObservations, combineSynchronizedAccountObservations, normalizeObservations, presetRange, validDate } from './domain.js';
import { label } from './i18n.js';
import { installInbox } from './inbox.js';
import { installStorageControls } from './storage-ui.js';
import { clearObservations, getLedger, saveAccounts, saveObservations } from './storage.js';
import { summaryCsv, downloadText, drawReport } from './export.js';
import { installCardSpending, installFinancialExport } from './financial-ui.js';

const checkingSynthetic = [
  { date: '2026-01-01', balance: 3200 }, { date: '2026-02-01', balance: 3450 },
  { date: '2026-03-01', balance: 8100 }, { date: '2026-04-01', balance: 8750 },
  { date: '2026-05-01', balance: 9100 }, { date: '2026-06-01', balance: 8940 },
  { date: '2026-07-01', balance: 9320 }, { date: '2026-07-18', balance: 8400 },
  { date: '2026-07-27', balance: 8710 }, { date: '2026-08-05', balance: 8975 },
  { date: '2026-08-12', balance: 4020 }, { date: '2026-08-17', balance: 4150 }
].map(item=>({...item,accountId:'checking'}));
const savingsSynthetic = [
  {date:'2026-01-01',balance:5000},{date:'2026-03-01',balance:5100},{date:'2026-05-01',balance:5300},{date:'2026-07-01',balance:5500},{date:'2026-08-15',balance:5750}
].map(item=>({...item,accountId:'savings'}));
const defaultAccounts=[{id:'checking',name:'Checking',type:'checking',currency:'USD'},{id:'savings',name:'Savings',type:'savings',currency:'USD'}];

const $ = selector => document.querySelector(selector);
let observations = [];
let accounts = [];
let transactions = [];
let selectedAccount = 'total';
let selectedPeriod = '30D';
let currentReport = null;
let returnToImportAfterAccount = false;
let editingCard = null;
let locale = 'en';
let range = { startDate: '2026-07-18', endDate: '2026-08-17' };

const money = value => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
const exactMoney = value => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'USD' }).format(value);
const dateText = date => new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
const periodText = () => selectedPeriod==='ALL'?label('all',locale):selectedPeriod==='CUSTOM'?label('custom',locale):selectedPeriod;
const accountObservations = accountId => normalizeObservations(observations.filter(item=>item.accountId===accountId));
const cashAccounts = () => accounts.filter(account=>account.type==='checking'||account.type==='savings');
const depositAccounts = () => accounts.filter(account => account.type !== 'credit');
const cardAccounts = () => accounts.filter(account => account.type === 'credit');
const hasDepositSpending = () => transactions.some(row => accountById(row.accountId)?.type !== 'credit');
const accountName = account => account.id==='checking'||account.id==='savings' ? label(account.type,locale) : account.name;
const accountById = id => accounts.find(account=>account.id===id);
const spendingView = () => selectedAccount === 'spending';
const aggregateView = () => ['total', 'cash', 'cards', 'spending'].includes(selectedAccount);
const cardView = () => selectedAccount === 'cards' || accountById(selectedAccount)?.type === 'credit';
const aggregateAccounts = () => {
  if (selectedAccount === 'cards') return cardAccounts();
  if (selectedAccount === 'cash') return cashAccounts();
  if (spendingView()) {
    const active = new Set(transactions.map(row => row.accountId));
    return accounts.filter(account => account.type === 'credit' || active.has(account.id));
  }
  return depositAccounts();
};
function visibleObservations() {
  if (spendingView()) return [];
  if (selectedAccount === 'total') return combineDepositObservations(observations, accounts);
  if (!aggregateView()) return accountObservations(selectedAccount);
  return combineSynchronizedAccountObservations(observations, aggregateAccounts().filter(account => accountObservations(account.id).length).map(account => account.id));
}

function reportingDates(visible = visibleObservations()) {
  const dates = visible.map(item => item.date);
  if (spendingView() || cardView() || !aggregateView()) {
    const ids = new Set(aggregateView() ? aggregateAccounts().map(account => account.id) : [selectedAccount]);
    for (const row of transactions) if (ids.has(row.accountId)) dates.push(row.date);
  }
  dates.sort();
  return { first: dates[0], last: dates.at(-1) };
}
const entryAccount = () => !aggregateView() ? selectedAccount
  : aggregateAccounts().find(account => !accountObservations(account.id).length)?.id || aggregateAccounts()[0]?.id;

function populateAccountControls(){
  const appendOption=(select,value,name)=>{const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);};
  $('#add-account').replaceChildren();$('#account-view').replaceChildren();$('#clear-scope').replaceChildren();
  appendOption($('#account-view'),'total',label('totalDeposits',locale));appendOption($('#account-view'),'cash',label('availableCash',locale));appendOption($('#clear-scope'),'all',label('allAccounts',locale));
  if (cardAccounts().length) appendOption($('#account-view'), 'cards', label('allCards', locale));
  if (hasDepositSpending()) appendOption($('#account-view'), 'spending', label('allSpending', locale));
  for (const account of accounts) {
    for (const selector of ['#add-account', '#account-view', '#clear-scope']) appendOption($(selector), account.id, accountName(account));
  }
  $('#account-view').value=selectedAccount;
  document.querySelectorAll('#account-type option').forEach(option=>option.textContent=label(option.value,locale));
}


function translate() {
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  const keys = { '#privacy-label':'privacy','#period-label':'reportingPeriod','#current-label':'currentBalance','#change-label':'balanceChange','#history-label':'balanceHistory','#empty-label':'noData','#share-title':'shareTitle','#share-help':'shareHelp','#summary-only':'summaryOnly','#share-local':'dataStaysLocal','#report-language-label':'language','#footer-privacy':'dataStaysLocal','#add-title':'addBalance' };
  for (const [selector, key] of Object.entries(keys)) $(selector).childNodes[0].nodeValue = label(key, locale);
  $('#import-button').textContent = label('import', locale); $('#share-button').textContent = label('share', locale); $('#add-button').textContent = `+ ${label('addBalance', locale)}`; $('#empty-add').textContent = label('addBalance', locale); $('#export-csv').textContent = label('exportCsv', locale); $('#export-png').textContent = label('exportPng', locale);$('#clear-data-button').textContent=label('clearData',locale);$('#clear-title').textContent=label('clearTitle',locale);$('#clear-help').textContent=label('clearHelp',locale);$('#clear-scope-label').textContent=label('clearScope',locale);$('#clear-warning').textContent=label('clearWarning',locale);$('#confirm-clear').textContent=label('clearData',locale);
  $('#view-label').textContent=label('accountView',locale);$('#add-account-label').textContent=label('account',locale);$('#new-account-button').textContent=`+ ${label('addAccount',locale)}`;$('#import-add-account').textContent=`+ ${label('addAccount',locale)}`;$('#account-help').textContent=label('accountHelp',locale);$('#account-name-label').textContent=label('accountName',locale);$('#account-type-label').textContent=label('accountType',locale);$('#maturity-label').textContent=label('maturityDate',locale);populateAccountControls();
  translateAccountForm();
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = label(node.dataset.copy, locale);
  inbox.render();
}

function drawChart(items) {
  const group = $('#chart-content'); group.replaceChildren();
  if (!items.length) return;
  const values = items.map(item => item.balance), min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const startTime = Date.parse(`${items[0].date}T00:00:00Z`), endTime = Date.parse(`${items.at(-1).date}T00:00:00Z`), timeSpan = endTime - startTime || 1;
  const xForDate = date => 70 + ((Date.parse(`${date}T00:00:00Z`) - startTime) / timeSpan) * 900;
  const tickDates = chartTimeTicks(items[0].date, items.at(-1).date);
  tickDates.slice(0,-1).forEach((date,index)=>{if(index%2)return;const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('x',String(xForDate(date)));rect.setAttribute('y','35');rect.setAttribute('width',String(xForDate(tickDates[index+1])-xForDate(date)));rect.setAttribute('height','270');rect.setAttribute('fill','var(--line)');rect.setAttribute('opacity','.14');group.append(rect);});
  for (let i = 0; i < 4; i += 1) {
    const y = 35 + i * 90;
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    Object.entries({ x1:70,x2:970,y1:y,y2:y,stroke:'var(--line)','stroke-width':1 }).forEach(([key,value])=>line.setAttribute(key,value)); group.append(line);
    const text = document.createElementNS('http://www.w3.org/2000/svg','text'); text.setAttribute('x','0'); text.setAttribute('y',String(y+5)); text.setAttribute('fill','var(--muted)'); text.setAttribute('font-size','14'); text.textContent=money(max-(i/3)*span); group.append(text);
  }
  const tickFormat = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    timeZone: 'UTC', month: 'short', ...(tickDates.length >= 7 ? { year: '2-digit' } : { day: 'numeric' })
  });
  tickDates.forEach((date,index) => {
    const x = xForDate(date);
    const grid = document.createElementNS('http://www.w3.org/2000/svg','line');
    Object.entries({x1:x,x2:x,y1:35,y2:305,stroke:'var(--line)','stroke-width':1,'stroke-dasharray':'3 7'}).forEach(([key,value])=>grid.setAttribute(key,value)); group.append(grid);
    const text = document.createElementNS('http://www.w3.org/2000/svg','text'); text.setAttribute('x',String(x)); text.setAttribute('y','344'); text.setAttribute('fill','var(--muted)'); text.setAttribute('font-size','14'); text.setAttribute('text-anchor',index===0?'start':index===tickDates.length-1?'end':'middle'); text.textContent=tickFormat.format(new Date(`${date}T00:00:00Z`)); group.append(text);
  });
  const points = items.map(item => `${xForDate(item.date)},${305-((item.balance-min)/span)*270}`).join(' ');
  const area = document.createElementNS('http://www.w3.org/2000/svg','polygon'); area.setAttribute('points',`${points} 970,305 70,305`); area.setAttribute('fill','color-mix(in srgb,var(--accent) 12%,transparent)'); group.append(area);
  const line = document.createElementNS('http://www.w3.org/2000/svg','polyline'); line.setAttribute('points',points); line.setAttribute('fill','none'); line.setAttribute('stroke','var(--accent)'); line.setAttribute('stroke-width','5'); line.setAttribute('stroke-linejoin','round'); line.setAttribute('stroke-linecap','round'); group.append(line);
  const labeled = new Set(chartLabelIndices(items));
  for (const [index,item] of items.entries()) {
    const cx=xForDate(item.date), cy=305-((item.balance-min)/span)*270;
    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle'); circle.setAttribute('cx',String(cx)); circle.setAttribute('cy',String(cy)); circle.setAttribute('r','6'); circle.setAttribute('fill','var(--surface)'); circle.setAttribute('stroke','var(--accent)'); circle.setAttribute('stroke-width','4'); const title=document.createElementNS('http://www.w3.org/2000/svg','title'); title.textContent=`${item.date}: ${money(item.balance)}`; circle.append(title); group.append(circle);
    if (labeled.has(index)) { const text=document.createElementNS('http://www.w3.org/2000/svg','text'); text.setAttribute('x',String(cx)); text.setAttribute('y',String(Math.max(22,cy-16))); text.setAttribute('text-anchor',index===0?'start':index===items.length-1?'end':'middle'); text.setAttribute('fill','var(--text)'); text.setAttribute('font-size','13'); text.setAttribute('font-weight','700'); text.setAttribute('paint-order','stroke'); text.setAttribute('stroke','var(--surface)'); text.setAttribute('stroke-width','5'); text.setAttribute('stroke-linejoin','round'); text.textContent=money(item.balance); group.append(text); }
  }
}

function render() {
  const visible=visibleObservations();
  const credit = cardView();
  const reportStart = credit && visible[0]?.date > range.startDate ? visible[0].date : range.startDate;
  currentReport = calculateReport(visible, reportStart, range.endDate);
  if (currentReport) currentReport.requestedStart = range.startDate;
  renderCards(accounts, transactions, range, selectedAccount);
  $('#clear-data-button').hidden = spendingView();
  $('#edit-card').hidden = accountById(selectedAccount)?.type !== 'credit';
  $('#current-label').textContent = label(credit ? 'currentCardBalance' : 'currentBalance', locale);
  $('#empty-label').textContent = label(credit ? 'noCardBalance' : 'noData', locale);
  $('#empty-state').classList.toggle('card-empty', credit);
  $('#account-description').textContent = aggregateView() ? aggregateAccounts().map(accountName).join(' + ') : accountName(accountById(selectedAccount));
  $('#share-button').disabled = !currentReport;
  document.querySelectorAll('[data-preset]').forEach(button=>button.classList.toggle('active',button.dataset.preset===selectedPeriod));
  $('#requested-range').textContent = `${dateText(range.startDate)} — ${dateText(range.endDate)}`;
  $('#start-date').value=range.startDate; $('#end-date').value=range.endDate;
  $('#empty-state').hidden = Boolean(currentReport) || spendingView(); $('#dashboard').hidden = !currentReport;
  $('#stale-warning').hidden=true;if (!currentReport) return;
  currentReport.viewKey = selectedAccount === 'total' ? 'totalDeposits'
    : selectedAccount === 'cash' ? 'availableCash'
      : selectedAccount === 'cards' ? 'allCards' : accountById(selectedAccount).type;
  currentReport.periodLabel=periodText();
  currentReport.periodKey=selectedPeriod==='ALL'?'all':selectedPeriod==='CUSTOM'?'custom':null;
  const formatMoney = credit ? exactMoney : money;
  const current=visible.at(-1);$('#current-balance').textContent=formatMoney(current.balance);
  const reportEnding=visible.find(item=>item.date===currentReport.ending.date);
  currentReport.staleComponents=aggregateView()&&!reportEnding.synchronized;
  const missing = aggregateView() && selectedAccount !== 'cash' ? aggregateAccounts().filter(account => !accountObservations(account.id).length) : [];
  currentReport.missingComponents = Boolean(missing.length);
  if(aggregateView()){const asOf=current.components.map(component=>`${accountName(accountById(component.accountId))} ${component.observation.date}`).join(' · ');$('#current-date').textContent=asOf;const warnings=[];if(missing.length)warnings.push(`${label('incompleteAccounts',locale)} ${missing.map(accountName).join(', ')}`);if(!current.synchronized)warnings.push(`${label('carriedBalances',locale)} ${asOf}`);if(warnings.length){$('#stale-warning').textContent=warnings.join('  ');$('#stale-warning').hidden=false;}}else{const account=accountById(selectedAccount);$('#current-date').textContent=dateText(current.date);$('#account-description').textContent=account.maturityDate?`${accountName(account)} · ${label('matures',locale)} ${dateText(account.maturityDate)}`:accountName(account);}
  const sign=currentReport.change>=0?'+':'';
  const polarity = credit ? -currentReport.change : currentReport.change;
  const changeClass = polarity > 0 ? 'positive' : polarity < 0 ? 'negative' : '';
  $('#balance-change').textContent=`${sign}${formatMoney(currentReport.change)}`; $('#balance-change').className=`metric-value compact ${changeClass}`;
  $('#percent-change').textContent=currentReport.percentageChange===null?'—':`${sign}${currentReport.percentageChange.toFixed(1)}%`; $('#percent-change').className=`change-percent ${changeClass}`;
  if(aggregateView()){const beginning=visible.find(item=>item.date===currentReport.beginning.date);const ending=visible.find(item=>item.date===currentReport.ending.date);const componentDates=item=>item.components.map(component=>`${accountName(accountById(component.accountId))} ${component.observation.date}`).join(', ');$('#actual-dates').textContent=`${label('actualDates',locale)}: ${componentDates(beginning)} → ${componentDates(ending)}`;}else{$('#actual-dates').textContent=`${label('actualDates',locale)}: ${currentReport.beginning.date} → ${currentReport.ending.date}`;} $('#chart-caption').textContent=`${currentReport.observations.length} ${label('observations',locale)} · ${dateText(currentReport.beginning.date)} — ${dateText(currentReport.ending.date)}`;
  drawChart(currentReport.observations);
}

function showStatus(key='saved') { $('#status').textContent=label(key,locale); $('#status').hidden=false; setTimeout(()=>$('#status').hidden=true,3000); }
function updateManualSign() { $('#manual-card-sign').hidden = accountById($('#add-account').value)?.type !== 'credit'; }
function openAdd() { $('#add-date').value=reportingDates().last || new Date().toISOString().slice(0,10); $('#add-account').value=entryAccount(); updateManualSign(); $('#add-dialog').showModal(); }
$('#add-account').addEventListener('change', updateManualSign);
document.querySelectorAll('.close-dialog').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
$('#empty-add').addEventListener('click',openAdd); $('#add-button').addEventListener('click',openAdd);
$('#add-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  if (button.disabled) return;
  button.disabled = true;
  $('#add-error').textContent = '';
  try {
    await saveObservations([{ accountId: $('#add-account').value, date: $('#add-date').value, balance: Number($('#add-balance').value) }]);
    refreshLedger(true);
    $('#add-dialog').close();
    showStatus();
  } catch {
    $('#add-error').textContent = label('storageError', locale);
  } finally {
    button.disabled = false;
  }
});
$('#language').addEventListener('change',event=>{locale=event.target.value;translate();render();});
$('#account-view').addEventListener('change', event => {
  selectedAccount = event.target.value;
  $('#custom-range').hidden = true;
  updateRange(true);
  render();
});
function translateAccountForm() {
  $('#account-title').textContent = label(editingCard ? 'editCard' : 'accountTitle', locale);
  $('#account-save').textContent = label(editingCard ? 'saveCard' : 'addAccount', locale);
}
function updateAccountFields() {
  const type = $('#account-type').value;
  $('#maturity-row').hidden = type !== 'cd';
  $('#card-terms').hidden = type !== 'credit';
  for (const control of ['#credit-limit', '#card-apr', '#minimum-payment']) $(control).disabled = type !== 'credit';
}
function openAccount(returnToImport = false, card = null) {
  returnToImportAfterAccount = returnToImport;
  editingCard = card;
  $('#account-form').reset();
  $('#account-type').value = card?.type ?? 'cd';
  $('#account-type').disabled = Boolean(card);
  $('#account-name').value = card?.name ?? '';
  $('#credit-limit').value = card?.creditLimit ?? '';
  $('#card-apr').value = card?.apr ?? '';
  $('#minimum-payment').value = card?.minimumPayment ?? '';
  $('#account-error').textContent = '';
  updateAccountFields();
  translateAccountForm();
  if (returnToImport) $('#import-dialog').close();
  $('#account-dialog').showModal();
  $('#account-name').focus();
}
$('#new-account-button').addEventListener('click',()=>openAccount());
$('#import-add-account').addEventListener('click',()=>openAccount(true));
$('#edit-card').addEventListener('click', () => openAccount(false, accountById(selectedAccount)));
$('#account-type').addEventListener('change', updateAccountFields);
$('#account-dialog').addEventListener('close',()=>{if(returnToImportAfterAccount){returnToImportAfterAccount=false;$('#import-dialog').showModal();}});
$('#account-form').addEventListener('submit', async event => {
  event.preventDefault();
  const name = $('#account-name').value.trim();
  if (!name || accounts.some(account => account.id !== editingCard?.id && accountName(account).toLowerCase() === name.toLowerCase())) {
    $('#account-error').textContent = label('accountNameError', locale);
    return;
  }
  const submit = $('#account-save');
  submit.disabled = true;
  const account = { id: editingCard?.id ?? crypto.randomUUID(), name, type: $('#account-type').value, currency: 'USD' };
  if (account.type === 'cd' && $('#account-maturity').value) account.maturityDate = $('#account-maturity').value;
  if (account.type === 'credit') {
    if ($('#credit-limit').value) account.creditLimit = Number($('#credit-limit').value);
    if ($('#card-apr').value) account.apr = Number($('#card-apr').value);
    if ($('#minimum-payment').value) account.minimumPayment = Number($('#minimum-payment').value);
  }
  try {
    await saveAccounts([account]);
    const resumeImport = returnToImportAfterAccount;
    returnToImportAfterAccount = false;
    const createdCard = account.type === 'credit' && !editingCard && !resumeImport;
    editingCard = null;
    $('#account-dialog').close();
    accounts = getLedger().accounts;
    if (createdCard) { selectedAccount = account.id; updateRange(true); }
    translate();
    render();
    if (resumeImport) {
      inbox.selectAccount(account.id);
      $('#import-dialog').showModal();
    }
    showStatus();
  } catch {
    $('#account-error').textContent = label('storageError', locale);
  } finally {
    submit.disabled = false;
  }
});
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const preset = button.dataset.preset;
    $('#range-error').textContent = '';
    $('#custom-range').hidden = preset !== 'CUSTOM';
    if (preset === 'CUSTOM') return;
    const { first, last: endDate } = reportingDates();
    if (!endDate) return;
    range = preset === 'ALL' ? { startDate: first, endDate } : presetRange(preset, endDate);
    if (range.startDate < first) range.startDate = first;
    selectedPeriod = preset;
    render();
  });
}
$('#apply-range').addEventListener('click', () => {
  const startDate = $('#start-date').value;
  const endDate = $('#end-date').value;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
    $('#range-error').textContent = label('invalidRange', locale);
    return;
  }
  $('#range-error').textContent = '';
  range = { startDate, endDate };
  selectedPeriod = 'CUSTOM';
  render();
});
function updatePreview(){if(currentReport)drawReport($('#report-preview'),currentReport,$('#report-language').value);}
$('#share-button').addEventListener('click',()=>{updatePreview();$('#share-dialog').showModal();}); $('#report-language').addEventListener('change',updatePreview);
$('#export-csv').addEventListener('click',()=>downloadText(`ledger-summary-${currentReport.ending.date}.csv`,summaryCsv(currentReport,$('#report-language').value),'text/csv;charset=utf-8'));
$('#export-png').addEventListener('click',()=>{$('#report-preview').toBlob(blob=>{const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`ledger-summary-${currentReport.ending.date}.png`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),0);},'image/png');});
$('#clear-data-button').addEventListener('click',()=>{$('#clear-scope').value=selectedAccount==='cards'?cardAccounts()[0].id:aggregateView()?'all':selectedAccount;$('#clear-dialog').showModal();});
$('#clear-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('#confirm-clear');
  if (button.disabled) return;
  button.disabled = true;
  $('#clear-error').textContent = '';
  try {
    const scope = $('#clear-scope').value;
    await clearObservations(scope === 'all' ? null : scope);
    refreshLedger();
    $('#clear-dialog').close();
    showStatus('cleared');
  } catch {
    $('#clear-error').textContent = label('storageError', locale);
  } finally {
    button.disabled = false;
  }
});

function updateRange(useAll) {
  const { first, last: endDate } = reportingDates();
  if (endDate) {
    selectedPeriod = useAll ? 'ALL' : '30D';
    range = useAll ? { startDate: first, endDate } : presetRange(selectedPeriod, endDate);
    if (range.startDate < first) range.startDate = first;
  } else {
    range = presetRange('30D', new Date().toISOString().slice(0, 10));
    selectedPeriod = '30D';
  }
}

function refreshLedger(useAll = false, findPopulatedView = false) {
  ({ accounts, observations, transactions } = getLedger());
  const selectedSpending = hasDepositSpending();
  if ((!aggregateView() && !accountById(selectedAccount)) || (selectedAccount === 'cards' && !cardAccounts().length)
    || (spendingView() && !selectedSpending)) selectedAccount = 'total';
  if (findPopulatedView && selectedAccount === 'total' && cardAccounts().length) {
    const cardIds = new Set(cardAccounts().map(account => account.id));
    const hasDeposits = observations.some(row => !cardIds.has(row.accountId));
    const hasCards = transactions.length || observations.some(row => cardIds.has(row.accountId));
    if (!hasDeposits && hasCards) {
      selectedAccount = selectedSpending ? 'spending' : 'cards';
      useAll = true;
    }
  }
  if (findPopulatedView && selectedAccount === 'total' && selectedSpending && !observations.length) {
    selectedAccount = 'spending';
    useAll = true;
  }
  updateRange(useAll);
  $('#custom-range').hidden = true;
  translate();
  render();
}

const translateLabel = key => label(key, locale);
const inbox = installInbox({
  t: translateLabel, accountName, selectedAccountId: () => accountById(selectedAccount)?.id ?? '',
  onImport: result => {
    if (result.depositSpendingImported) selectedAccount = 'spending';
    refreshLedger(true);
    showStatus();
  }
});
const renderCards = installCardSpending({ t: translateLabel, accountName, money: exactMoney,
  onChange: () => { ({ transactions } = getLedger()); render(); }
});
$('#card-import').addEventListener('click', () => $('#import-button').click());
$('#recover-card-categories').addEventListener('click', inbox.openCategoryRecovery);
installFinancialExport(translateLabel);
translate();
await installStorageControls({
  t: translateLabel, defaultAccounts, demoObservations: [...checkingSynthetic, ...savingsSynthetic],
  onUnlock: () => refreshLedger(false, true),
  onChange: () => { refreshLedger(true, true); showStatus(); }
});
