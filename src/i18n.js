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
  confirmStatementBalances: ['I checked the accounts, dates, and posted USD amounts.', '我已核对账户、日期和以美元计的已入账金额。'],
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
  undoConflict: ['Undo stopped because a balance or transaction was edited after the import.', '导入后有余额或交易被编辑，撤销已停止。']
};
for (const [key, [en, zh]] of Object.entries(handoffCopy)) {
  messages.en[key] = en;
  messages.zh[key] = zh;
}

const financialCopy = {
  accountTitle: ['Add account', '添加账户'],
  accountHelp: ['Track a deposit account or credit card.', '记录存款账户或信用卡。'],
  clearTitle: ['Clear account data', '清除账户数据'],
  clearHelp: ['This removes recorded balances and card transactions for the selected accounts. Account names and terms will remain.', '此操作会清除所选账户的余额记录和信用卡交易，并保留账户名称及条款。'],
  cleared: ['Account data cleared.', '账户数据已清除。'],
  credit: ['Credit card', '信用卡'],
  allCards: ['All credit cards', '所有信用卡'],
  creditLimit: ['Credit limit in USD (optional)', '信用额度（美元，可选）'],
  cardApr: ['APR in percent (optional)', '年利率（百分比，可选）'],
  minimumPayment: ['Minimum payment in USD (optional)', '最低还款额（美元，可选）'],
  editCard: ['Edit card details', '编辑信用卡信息'],
  saveCard: ['Save card details', '保存信用卡信息'],
  currentCardBalance: ['Current card balance', '当前信用卡余额'],
  noCardBalance: ['Add a posted balance to track how much you owe.', '添加已入账余额以跟踪欠款。'],
  cardBalancesOnly: ['Balances only', '仅余额'],
  cardImportMode: ['Import mode', '导入方式'],
  depositSpendingMode: ['Selected spending only', '仅导入所选支出'],
  depositSpendingTitle: ['Deposit account spending', '存款账户支出'],
  allSpending: ['All spending', '所有支出'],
  depositAmountSign: ['Withdrawal sign in this file', '文件中支取金额的正负号'],
  positiveWithdrawals: ['Withdrawals are positive', '支取金额为正数'],
  negativeWithdrawals: ['Withdrawals are negative', '支取金额为负数'],
  depositSpendingDescriptionNeeded: ['Choose the description column to review purchases and refunds.', '请选择描述列，以审核消费和退款。'],
  depositSpendingSelectionNeeded: ['Select the purchases and refunds you want to include.', '请选择要纳入支出报告的消费和退款。'],
  depositKeyword: ['Find purchases or refunds', '搜索消费或退款'],
  depositSelectionHelp: ['Search for a merchant, such as Target. Review purchases before selecting them. Select a credit only when it is a purchase refund. Ledger filters out recognized transfers and payoffs.', '搜索商户，例如 Target。请审核消费后再选择。仅在款项是购物退款时选择入账款项。Ledger 会过滤识别出的转账和还款。'],
  depositSelectPurchases: ['Select matching purchases', '选择匹配的消费'],
  depositSelectionCount: ['{count} selected in this file · {amount} net spending', '此文件已选择 {count} 笔 · 净支出 {amount}'],
  depositRowsExcluded: ['Recognized non-spending rows excluded', '已排除识别出的非支出记录'],
  depositNoMatchingRows: ['No purchases or refund candidates match this search.', '没有匹配此搜索的消费或可能的退款。'],
  depositRefundCandidate: ['Credit to review', '待审核入账款项'],
  cardSpending: ['Card spending', '信用卡支出'],
  cardTransactions: ['Transactions', '交易'],
  cardBalanceColumn: ['Posted card balance column', '信用卡已入账余额列'],
  cardBalanceSignHelp: ['Use positive balances for amounts owed and negative balances for card credits.', '欠款余额用正数表示，卡内贷方余额用负数表示。'],
  duplicateRowsIgnored: ['Duplicate rows ignored', '已忽略重复行'],
  noNewImportRows: ['These files contain no new balances or transactions.', '这些文件中没有新的余额或交易。'],
  cardDeduplicationHelp: ['Without transaction IDs, entries with the same date, amount, and description count as one. Map a description or transaction ID if your export has one.', '没有交易编号时，日期、金额和描述相同的记录计为一笔。若文件包含描述或交易编号，请选择相应列。'],
  skipColumn: ['Skip this column', '跳过此列'],
  amountColumn: ['Amount column', '金额列'],
  descriptionColumn: ['Description column', '描述列'],
  categoryColumn: ['Category column', '类别列'],
  typeColumn: ['Transaction type column (optional)', '交易类型列（可选）'],
  transactionIdColumn: ['Unique transaction ID column', '唯一交易编号列'],
  cardAmountSign: ['Charge sign in this file', '文件中扣款的正负号'],
  positiveCharges: ['Charges are positive', '扣款为正数'],
  negativeCharges: ['Charges are negative', '扣款为负数'],
  cardMappingNeeded: ['Choose the date and amount columns.', '请选择日期列和金额列。'],
  cardColumnConflict: ['A column is selected more than once. Choose a separate column for each field, or skip an optional field such as transaction type.', '有一列被重复选择。请为每个字段选择不同的列，或跳过交易类型等可选字段。'],
  cardSignNeeded: ['Choose whether charges are positive or negative in this file.', '请选择文件中的扣款为正数还是负数。'],
  invalidCardRows: ['Check that each transaction has a valid posting date and a signed USD amount.', '请检查每笔交易是否有有效入账日期和带正负号的美元金额。'],
  cardIdConflict: ['A transaction ID has different details in the imported data. Check the source files and ID column before retrying.', '导入数据中同一交易编号对应的详情不同。请检查源文件和编号列后重试。'],
  needsReview: ['Needs review', '待审核'],
  cardSearchTransactions: ['Search transactions', '搜索交易'],
  cardFilterCategory: ['Filter by category', '按类别筛选'],
  allCardCategories: ['All categories', '所有类别'],
  noMatchingCardTransactions: ['No transactions match these filters.', '没有交易符合当前筛选条件。'],
  cardSelectTransaction: ['Select transaction', '选择交易'],
  cardSelectPage: ['Select transactions on this page', '选择本页交易'],
  cardSelectMatch: ['Select matching transaction', '选择匹配的交易'],
  cardSelectMatches: ['Select all {count} matches', '选择所有 {count} 笔匹配交易'],
  cardSelectionCount: ['{count} selected', '已选择 {count} 笔'],
  cardClearSelection: ['Clear selection', '取消选择'],
  cardSetCategory: ['Set category', '设置类别'],
  cardSearchCategories: ['Search categories', '搜索类别'],
  noMatchingCardCategories: ['No categories match your search.', '没有匹配的类别。'],
  cardApplyCategory: ['Apply category', '应用类别'],
  categoryScopeOne: ['Apply a category to 1 transaction.', '为 1 笔交易设置类别。'],
  categoryScopeMany: ['Apply one category to {count} selected transactions.', '为已选的 {count} 笔交易设置同一类别。'],
  noBulkCategoryChanges: ['The selected transactions already use this category.', '所选交易已使用此类别。'],
  categoryHelpHealth: ['Gym and fitness, medical care, and pharmacy.', '健身房和健身、医疗和药房。'],
  categoryHelpEntertainment: ['News subscriptions, streaming, games, and other media.', '新闻订阅、流媒体、游戏和其他媒体。'],
  categoryHelpEducation: ['Courses, tuition, and news or books used for structured study.', '课程、学费以及用于系统学习的新闻或书籍。'],
  recheckCardCategories: ['Recheck categories', '重新检查类别'],
  recoverCardCategories: ['Recover CSV categories', '恢复 CSV 类别'],
  categoryRecoveryHelp: ['Choose the original card CSV. Ledger uses existing transactions to suggest the original date column and charge sign when it finds a clear match. This only updates matching transactions.', '请选择原始信用卡 CSV。找到明确匹配时，Ledger 会根据现有交易建议日期列和扣款正负号。此操作仅更新匹配的交易。'],
  matchedCategoryRows: ['Matching saved transactions', '匹配的已保存交易'],
  categorizeGroups: ['Categorize groups', '批量分类'],
  categoryGroupHelp: ['Assign one category to matching uncategorized purchases and refunds on the same account in this reporting period.', '为当前报告期内同一账户中匹配的未分类购物和退款统一设置类别。'],
  categoryGroupBy: ['Group by', '分组依据'],
  groupByMerchant: ['Merchant description', '商户描述'],
  groupByIssuerCategory: ['Issuer category', '发卡行类别'],
  rememberCategoryGroup: ['Use this category on future matching imports for this account', '将此类别用于该账户今后导入的匹配交易'],
  applyCategoryGroup: ['Apply', '应用'],
  categoryGroupsEmpty: ['No unedited, uncategorized purchases or refunds match this grouping in the selected period.', '所选日期范围内没有符合此分组且未经编辑的未分类购物或退款。'],
  moreCategoryGroups: ['Show more groups', '显示更多分组'],
  rememberedCategoryGroups: ['Remembered categories', '已记住的类别'],
  removeCategoryRule: ['Remove rule', '删除规则'],
  categoryRuleRemoved: ['Rule removed. Existing categories were kept.', '规则已删除，现有类别已保留。'],
  cardRecheckResult: ['Updated {count} transactions in this period.', '已更新此日期范围内的 {count} 笔交易。'],
  refreshCategoriesFromFile: ['Refresh categories for matching transactions only', '仅刷新匹配交易的类别'],
  submitCategoryRefresh: ['Refresh categories', '刷新类别'],
  noCategoriesRefreshed: ['No category or transaction-type updates found.', '未找到可更新的类别或交易类型。'],
  noCardTransactions: ['No posted transactions recorded in this range.', '此日期范围内没有已入账交易记录。'],
  amount: ['Amount', '金额'],
  description: ['Description', '描述'],
  transactionKind: ['Kind', '类型'],
  spendingCategory: ['Category', '类别'],
  cardTotalsHelp: ['Net spending includes classified purchases, fees and interest, less refunds.', '净支出为已分类的购物、费用和利息减去退款。'],
  spendingByCategory: ['Net spending by category', '分类净支出'],
  spendingCategoryPie: ['Charges by category', '分类消费金额'],
  spendingSharePercent: ['Share', '占比'],
  spendingCardPie: ['Charges by card', '各卡消费金额'],
  spendingAccountPie: ['Charges by account', '各账户消费金额'],
  spendingPieBasis: ['Charges before refunds', '扣除退款前的金额'],
  spendingMonthlyAverage: ['Average monthly spending', '平均每月支出'],
  spendingCategoryAverageTitle: ['Average monthly spending by category', '各类别平均每月支出'],
  spendingCategoryAverageColumn: ['Avg / month', '月均支出'],
  spendingPeriodTotal: ['Period total', '期间合计'],
  spendingCategoryAverageBasis: ['Every category uses the same {months} months of recorded spending or refunds.', '每个类别的平均值都按同样的 {months} 个有支出或退款记录的月份计算。'],
  spendingMonthlyChart: ['Net spending by month', '每月净支出'],
  spendingMonthlyCoverage: ['Recorded spending or refunds in {months} of {total} months. The average includes partial months.', '共 {total} 个月中有 {months} 个月记录了支出或退款。平均值包含未满整月的数据。'],
  spendingStackHelp: ['Colors show net spending by category. Negative category totals appear below zero.', '颜色表示各类别的净支出。类别合计为负数时显示在零线下方。'],
  spendingStackDetailHelp: ['Select a month for exact category amounts.', '选择月份可查看各类别的确切金额。'],
  spendingStackDetailEmpty: ['Spending and refunds offset each other in every category.', '每个类别的支出和退款都相互抵消。'],
  spendingChartsEmpty: ['No spending or refunds recorded in this period.', '此期间没有支出或退款记录。'],
  spendingNoData: ['No data', '无数据'],
  spendingAnonymousCard: ['Card {count}', '卡片 {count}'],
  spendingAnonymousAccount: ['Account {count}', '账户 {count}'],
  shareReportType: ['Report type', '报告类型'],
  shareReportDate: ['Report date', '报告日期'],
  shareBalance: ['Balances', '余额'],
  shareSpending: ['Spending', '支出'],
  shareSpendingHelp: ['Includes the selected period, spending charts, and averages. Account and card names are replaced with generic labels.', '包含所选期间、支出图表和平均值。账户和信用卡名称以通用标签代替。'],
  sharePreview: ['Export preview', '导出预览'],
  sharePngError: ['Ledger could not create the PNG. Try again.', '无法生成 PNG，请重试。'],
  netSpending: ['Net spending', '净支出'],
  refunds: ['Refunds', '退款'],
  cardPayments: ['Card payments', '信用卡还款'],
  statementCredits: ['Statement credits', '账单抵扣'],
  purchase: ['Purchase', '购物'], refund: ['Refund', '退款'], payment: ['Card payment', '信用卡还款'], transfer: ['Transfer', '转账'],
  cardFee: ['Fee', '费用'], cardInterest: ['Interest', '利息'],
  statementCredit: ['Statement credit', '账单抵扣'],
  groceries: ['Groceries', '食品杂货'], dining: ['Dining', '餐饮'], transport: ['Transport', '交通'], housing: ['Housing', '住房'],
  utilities: ['Utilities', '公用事业'], shopping: ['Shopping', '购物'], health: ['Health', '医疗健康'], travel: ['Travel', '旅行'],
  entertainment: ['Entertainment', '娱乐'], education: ['Education', '教育'], insurance: ['Insurance', '保险'], charity: ['Charity', '慈善'],
  personal: ['Personal', '个人支出'], professionalServices: ['Professional services', '专业服务'],
  fees: ['Fees', '费用'], interest: ['Interest', '利息'], otherSpending: ['Other', '其他'], uncategorized: ['Uncategorized', '未分类'],
  previous: ['Previous', '上一页'], next: ['Next', '下一页'],
  adviserExport: ['ChatGPT export', '导出给 ChatGPT'],
  adviserHelp: ['Review the exact JSON, download it, then attach it in ChatGPT. Ledger leaves out names, transaction descriptions, and account identifiers.', '查看并下载完整的 JSON，再将其附加到 ChatGPT。导出内容会省略名称、交易描述和账户标识。'],
  adviserDetails: ['Include anonymous account details and card APRs', '包含匿名账户详情和信用卡年利率'],
  adviserExact: ['Share exact amounts instead of rounding to $10', '分享精确金额而非四舍五入至 10 美元'],
  exportStart: ['Start date', '开始日期'], exportEnd: ['End date', '结束日期'],
  planningInputs: ['Optional planning inputs', '可选的财务规划数据'],
  monthlyIncome: ['Monthly take-home income in USD', '每月税后收入（美元）'],
  monthlyEssentials: ['Monthly essential expenses paid outside cards in USD', '每月未通过信用卡支付的必要支出（美元）'],
  monthlySavingsGoal: ['Monthly savings goal in USD', '每月储蓄目标（美元）'],
  adviserPreview: ['Exact export preview', '完整导出预览'],
  adviserDownload: ['Download JSON', '下载 JSON'],
  vaultLocationHelp: ['Each address and browser profile has its own vault. Use your original address or restore an encrypted backup to move your data.', '每个地址和浏览器配置文件都有独立的保险库。请使用原地址，或通过恢复加密备份转移数据。']
};
for (const [key, [en, zh]] of Object.entries(financialCopy)) {
  messages.en[key] = en;
  messages.zh[key] = zh;
}
