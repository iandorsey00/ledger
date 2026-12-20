export const messages = {
  en: {
    appName: '家计 Ledger', privacy: 'Private by design · Stored on this device', account: 'Account', importAccount: 'Import into account', importAccountHelp: 'Every balance in this file will be assigned to this account.', accountView: 'Account view', combinedCash: 'Combined cash', checking: 'Checking', savings: 'Savings', currentBalance: 'Current Balance', balanceChange: 'Balance Change', balanceHistory: 'Balance History', reportingPeriod: 'Reporting Period', import: 'Import', share: 'Share', addBalance: 'Add balance', date: 'Date', balance: 'Balance', beginningBalance: 'Beginning balance', endingBalance: 'Ending balance', actualDates: 'Observations used', noData: 'Add a balance or import a CSV to begin.', importTitle: 'Import balance CSV', importHelp: 'Choose columns for a CSV containing historical balances. The file stays on this device.', csvFile: 'CSV file', dateColumn: 'Date column', balanceColumn: 'Balance column', preview: 'Preview', importBalances: 'Import balances', cancel: 'Cancel', shareTitle: 'Share summary', shareHelp: 'Only the period, balances, change, and chart are included. No descriptions or source filenames.', language: 'Report language', exportCsv: 'Export CSV', exportPng: 'Export PNG', summaryOnly: 'Summary (recommended)', custom: 'Custom', saved: 'Your changes have been saved.', invalidCsv: 'Choose a valid CSV with date and balance columns.', dataStaysLocal: 'Nothing is uploaded. Exports are created locally.', clearData: 'Clear data', clearTitle: 'Clear balance data', clearHelp: 'This permanently removes balance observations stored in this browser. Account names will remain.', clearScope: 'Data to clear', clearWarning: 'This cannot be undone. Export anything you want to keep before continuing.'
  },
  zh: {
    appName: '家计 Ledger', privacy: '隐私优先 · 数据仅存于此设备', account: '账户', importAccount: '导入至账户', importAccountHelp: '此文件中的每条余额记录都将归入此账户。', accountView: '账户视图', combinedCash: '合并现金', checking: '支票账户', savings: '储蓄账户', currentBalance: '当前余额', balanceChange: '余额变化', balanceHistory: '余额趋势', reportingPeriod: '报告期间', import: '导入', share: '分享', addBalance: '添加余额', date: '日期', balance: '余额', beginningBalance: '期初余额', endingBalance: '期末余额', actualDates: '采用的观测日期', noData: '添加余额或导入 CSV 以开始。', importTitle: '导入余额 CSV', importHelp: '为含历史余额的 CSV 选择列。文件始终留在此设备。', csvFile: 'CSV 文件', dateColumn: '日期列', balanceColumn: '余额列', preview: '预览', importBalances: '导入余额', cancel: '取消', shareTitle: '分享摘要', shareHelp: '仅包含期间、余额、变化和图表，不包含描述或源文件名。', language: '报告语言', exportCsv: '导出 CSV', exportPng: '导出 PNG', summaryOnly: '摘要（推荐）', custom: '自定义', saved: '你的更改已保存。', invalidCsv: '请选择含日期列和余额列的有效 CSV。', dataStaysLocal: '不会上传任何内容。导出文件在本机生成。', clearData: '清除数据', clearTitle: '清除余额数据', clearHelp: '这会永久删除存储在此浏览器中的余额观测记录。账户名称会保留。', clearScope: '要清除的数据', clearWarning: '此操作无法撤销。请先导出所有需要保留的数据。'
  }
};

messages.en.cleared = 'Balance data cleared.';
messages.zh.cleared = '余额数据已清除。';
messages.en.ready = 'Ready';
messages.zh.ready = '已准备';
messages.en.importFiles = 'Import files';
messages.zh.importFiles = '导入文件';
messages.en.confirmBalance = 'I confirm the selected column is a running account balance, not a transaction amount.';
messages.zh.confirmBalance = '我确认所选列是账户运行余额，而不是单笔交易金额。';
messages.en.confirmBalanceError = 'Confirm that the selected column is a running account balance.';
messages.zh.confirmBalanceError = '请确认所选列是账户运行余额。';
messages.en.replaceExisting = 'Replace existing balance data for each imported account (recommended).';
messages.zh.replaceExisting = '替换每个导入账户的现有余额数据（推荐）。';
messages.en.mismatchedDates = 'Account balances have different as-of dates. The latest combined value may include stale data:';
messages.zh.mismatchedDates = '账户余额的截止日期不同。最新合并值可能包含过期数据：';
messages.en.rowOrder = 'CSV row order';
messages.zh.rowOrder = 'CSV 行顺序';
messages.en.chooseOrder = 'Choose row order';
messages.zh.chooseOrder = '选择行顺序';
messages.en.oldestFirst = 'Oldest transactions first';
messages.zh.oldestFirst = '最早交易在前';
messages.en.newestFirst = 'Newest transactions first';
messages.zh.newestFirst = '最新交易在前';
messages.en.ambiguousOrder = 'The row order is mixed or ambiguous. Choose how transactions are ordered before importing.';
messages.zh.ambiguousOrder = '行顺序混合或不明确。请在导入前选择交易排列方式。';
messages.en.blankBalancesIgnored = 'Blank pending balances ignored';
messages.zh.blankBalancesIgnored = '已忽略空白待处理余额';
messages.en.all = 'All';
messages.zh.all = '全部';
Object.assign(messages.en, { totalDeposits: 'Total deposits', availableCash: 'Available cash', cd: 'Certificate of deposit (CD)', other: 'Other deposit', addAccount: 'Add account', accountTitle: 'Add deposit account', accountHelp: 'Create a separate balance history for each account.', accountName: 'Account name', accountType: 'Account type', maturityDate: 'Maturity date (optional)', allAccounts: 'All accounts', accountNameError: 'Enter a distinct account name.', incompleteAccounts: 'Accounts without balances are not included:', carriedBalances: 'Some account balances are carried forward from earlier dates:' });
Object.assign(messages.zh, { totalDeposits: '存款总额', availableCash: '可用现金', cd: '定期存款（CD）', other: '其他存款', addAccount: '添加账户', accountTitle: '添加存款账户', accountHelp: '为每个账户建立独立的余额记录。', accountName: '账户名称', accountType: '账户类型', maturityDate: '到期日（可选）', allAccounts: '所有账户', accountNameError: '请输入不重复的账户名称。', incompleteAccounts: '以下账户尚无余额，未计入总额：', carriedBalances: '部分账户余额沿用较早日期的记录：' });
messages.en.shareStale = 'Some balances use earlier observations; check the account dates in the app.';
messages.zh.shareStale = '部分余额采用较早的记录；请在应用中核对各账户日期。';
messages.en.shareMissing = 'Accounts without balance data are excluded from this total.';
messages.zh.shareMissing = '尚无余额数据的账户未计入此总额。';
messages.en.matures = 'Matures';
messages.zh.matures = '到期日';
messages.en.observations = 'observations';
messages.zh.observations = '条余额记录';

export function label(key, mode = 'en') {
  if (mode === 'bi') return `${messages.en[key]} / ${messages.zh[key]}`;
  return messages[mode]?.[key] || messages.en[key] || key;
}

const handoffCopy = {
  inbox: ['Import inbox', '导入收件箱'],
  inboxHelp: ['Drop CSV or TSV statements, or choose files to review them together.', '拖入 CSV 或 TSV 对账单，或选择多个文件一起审核。'],
  statementFiles: ['Statement files', '对账单文件'],
  confirmStatementBalances: ['I checked the accounts, date columns, and posted balances in USD.', '我已核对账户、日期列和以美元计的已入账余额。'],
  removeFile: ['Remove file', '移除文件'],
  invalidRange: ['Choose a start date on or before the end date.', '请选择不晚于结束日期的开始日期。'],
  choose: ['Choose…', '请选择…'],
  files: ['files', '个文件'],
  duplicateFile: ['This file has already been included. It will be skipped.', '此文件已包含在内，将跳过。'],
  mappingNeeded: ['Choose the date and posted balance columns.', '请选择日期列和已入账余额列。'],
  accountNeeded: ['Choose a destination account.', '请选择导入账户。'],
  orderNeeded: ['Confirm row order to identify the last posted balance for each day.', '请确认行顺序，以识别每日最后一笔已入账余额。'],
  invalidRows: ['Check the selected columns for unsupported dates or balances.', '请检查所选列中是否有不支持的日期或余额。'],
  statementFileType: ['Choose a .csv or .tsv statement file.', '请选择 .csv 或 .tsv 格式的对账单文件。'],
  statementFileSize: ['This file exceeds 5 MB. Export a shorter date range and try again.', '此文件超过 5 MB。请缩短导出日期范围后重试。'],
  statementEncoding: ['This file is not valid UTF-8. Export it as a UTF-8 CSV or TSV and try again.', '此文件的编码不是有效的 UTF-8。请导出为 UTF-8 CSV 或 TSV 后重试。'],
  statementStructure: ['Ledger could not find a valid CSV or TSV table. Use a header row with at least two unique, nonblank column names, followed by data rows with the same number of fields.', 'Ledger 无法识别有效的 CSV 或 TSV 表格。请在表头填写至少两个不重复的非空列名，并确保每行数据的字段数与表头一致。'],
  statementDelimiter: ['Ledger could not determine whether commas or tabs separate the columns. Export the statement again using one separator.', 'Ledger 无法确定列之间使用逗号还是制表符分隔。请使用一种分隔符重新导出对账单。'],
  statementMetadataColumns: ['Ledger found more than one institution, account identifier, or currency column for the same field. Keep one column for each field.', 'Ledger 发现机构、账户标识或币种存在重复的对应列。每个字段请只保留一列。'],
  statementMetadataValues: ['The institution, account identifier, or currency column has missing or different values. Use one account and currency per file, with consistent values in those columns.', '机构、账户标识或币种列中有空值或不同的值。每个文件应只包含一个账户和一种币种，并确保这些列中的值一致。'],
  statementReadFailed: ['Ledger could not read this file. Choose it again or try a fresh export.', 'Ledger 无法读取此文件。请重新选择文件或重新导出后再试。'],
  unsupportedCurrency: ['This balance dashboard currently supports USD statements. This file uses another currency.', '余额面板目前支持美元对账单。此文件使用其他币种。'],
  fileLimit: ['Up to 30 files can be reviewed at a time.', '每次最多可审核 30 个文件。'],
  overlap: ['This period overlaps recorded balances for this account.', '此期间与该账户已有的余额记录重叠。'],
  balanceConflict: ['Some dates have a different balance already recorded.', '部分日期已有不同的余额记录。'],
  batchConflict: ['Two files disagree on an account balance for the same date. Remove one of them and review again.', '两个文件对同一账户同一天的余额记录不一致。请移除其中一个后重新审核。'],
  replaceDates: ['Replace conflicting balances on the listed dates', '替换所列日期中冲突的余额'],
  rememberSource: ['Remember this account and these columns for this statement source', '记住此来源对应的账户和所选列'],
  rememberColumns: ['Remember these columns for this file layout', '记住此文件格式的所选列'],
  dateFormat: ['Numeric date order', '数字日期顺序'],
  monthFirst: ['Month / day / year', '月 / 日 / 年'],
  dayFirst: ['Day / month / year', '日 / 月 / 年'],
  dateFormatNeeded: ['Confirm whether numeric dates put the month or day first.', '请确认数字日期中的月份和日期顺序。'],
  loadDemo: ['Load fictional sample balances on a fresh install', '在首次使用时加载虚构示例余额'],
  storage: ['Storage', '存储'],
  storageHelp: ['Save an encrypted backup somewhere outside this project. Keep its passphrase separately.', '请将加密备份保存到项目目录之外，并单独保管口令。'],
  storageError: ['Ledger could not save or read local data. Close other Ledger tabs and reload before retrying.', '无法读写本地数据。请关闭其他 Ledger 标签页，重新加载后再试。'],
  passphrase: ['Passphrase', '口令'],
  confirmPassphrase: ['Confirm passphrase', '确认口令'],
  passphraseMismatch: ['Enter the same passphrase in both fields.', '请在两个字段中输入相同的口令。'],
  createVault: ['Create encrypted storage', '创建加密存储'],
  createVaultHelp: ['Choose a long, unique passphrase (at least 12 characters). Existing balances in this browser will be migrated. Keep the passphrase safe. It is needed to open backups.', '请选择至少 12 个字符的独立长口令。此浏览器中的现有余额将迁移。请妥善保管口令，打开备份时需要使用。'],
  unlock: ['Unlock Ledger', '解锁 Ledger'],
  unlockHelp: ['Enter your passphrase to open your local ledger.', '请输入口令以打开本地账本。'],
  unlockError: ['Could not unlock Ledger. Check your passphrase and try again.', '无法解锁 Ledger。请检查口令并重试。'],
  backup: ['Download backup', '下载备份'],
  lock: ['Lock Ledger', '锁定 Ledger'],
  restore: ['Restore backup', '恢复备份'],
  restoreHelp: ['Restoring replaces the current ledger and uses the backup’s passphrase. Download your current backup first.', '恢复会替换当前账本并使用备份的口令。请先下载当前备份。'],
  backupFile: ['Backup file', '备份文件'],
  confirmRestore: ['Replace the current ledger with this backup', '用此备份替换当前账本'],
  restoreRequired: ['Choose a backup, enter its passphrase, and confirm replacement.', '请选择备份、输入其口令，并确认替换。'],
  restoreError: ['Could not restore this backup. Check the file and its passphrase.', '无法恢复此备份。请检查文件和口令。'],
  importHistory: ['Import history', '导入历史'],
  undoImport: ['Undo latest import', '撤销最近一次导入'],
  undoConflict: ['A balance was edited after the import. Undo would overwrite the edit.', '导入后有余额被编辑。撤销会覆盖该编辑。']
};
for (const [key, [en, zh]] of Object.entries(handoffCopy)) {
  messages.en[key] = en;
  messages.zh[key] = zh;
}
