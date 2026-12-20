import { spendingCategories, summarizeCardSpending } from './cards.js';
import { accountTypes, cents, fromCents, validDate } from './domain.js';

const month = date => validDate(date) ? date.slice(0, 7) : null;
const sum = values => fromCents(values.reduce((total, amount) => total + cents(amount), 0n));
const contextKeys = ['monthly_take_home_income', 'monthly_non_card_essentials', 'monthly_savings_goal'];

export function financialSnapshot(ledger, range, { exact = false, details = false, context = {} } = {}) {
  const { startDate, endDate } = range;
  const round = amount => amount == null ? null : exact ? amount : Math.round(amount / 10) * 10 || 0;
  const accounts = ledger.accounts.filter(account => accountTypes.includes(account.type));
  const listed = new Map(accounts.map(account => [account.id, account]));
  const isCard = row => listed.get(row.accountId)?.type === 'credit';
  const observations = ledger.observations.filter(row => row.date <= endDate).sort((a, b) => a.date.localeCompare(b.date));
  const inRange = (ledger.transactions ?? []).filter(row => row.date >= startDate && row.date <= endDate);
  const cardRowsInRange = inRange.filter(isCard);
  const depositRowsInRange = inRange.filter(row => !isCard(row));
  const months = new Set([month(startDate), month(endDate)]);
  const spending = new Map();
  for (const row of observations) if (row.date >= startDate) months.add(month(row.date));
  for (const row of inRange) {
    const key = month(row.date);
    months.add(key);
    if (!spending.has(key)) spending.set(key, []);
    spending.get(key).push(row);
  }

  function spendingTotals(rows) {
    const result = summarizeCardSpending(rows);
    return {
      recorded_transactions: result.transactionCount, transactions_needing_review: result.reviewCount,
      charges: rows.length ? round(result.charges) : null, refunds: rows.length ? round(result.refunds) : null,
      payments: rows.length ? round(result.payments) : null, statement_credits: rows.length ? round(result.statementCredits) : null,
      net_spending: rows.length ? round(result.netSpending) : null,
      categories: result.categories.filter(item => spendingCategories.includes(item.category))
        .map(item => ({ category: item.category, amount: round(item.amount) }))
    };
  }

  const latest = new Map();
  let cursor = 0;
  function balancesByType() {
    return accountTypes.flatMap(type => {
      const group = accounts.filter(account => account.type === type);
      if (!group.length) return [];
      const known = group.map(account => latest.get(account.id)).filter(Boolean);
      return [{
        type, tracked_accounts: group.length, accounts_with_balances: known.length,
        total_balance: known.length ? round(sum(known.map(row => row.balance))) : null,
        oldest_balance_month: month(known.map(row => row.date).sort()[0])
      }];
    });
  }
  const monthly = [...months].sort().map(key => {
    while (cursor < observations.length && month(observations[cursor].date) <= key) {
      const row = observations[cursor++];
      latest.set(row.accountId, row);
    }
    const rows = spending.get(key) ?? [];
    return { month: key, balances: balancesByType(), card_spending: spendingTotals(rows.filter(isCard)),
      ...(depositRowsInRange.length && { selected_deposit_spending: spendingTotals(rows.filter(row => !isCard(row))), combined_spending: spendingTotals(rows) }) };
  });

  const cardMonths = new Map();
  for (const row of cardRowsInRange) {
    const key = month(row.date);
    if (!cardMonths.has(key)) cardMonths.set(key, new Set());
    cardMonths.get(key).add(row.accountId);
  }
  const reported = {
    format: 'ledger-financial-snapshot', version: 1, currency: 'USD',
    period: { from_month: month(startDate), through_month: month(endDate), boundary_months_may_be_partial: true },
    dollar_rounding: exact ? 'exact' : 'nearest 10 USD, independently for each figure',
    notes: [
      'Use the recorded balances and spending to help with budgeting, emergency savings and paying down card debt. Ask which important financial inputs are missing.',
      'Balances are the latest recorded amounts at each month end or the end of the selected period. Earlier balances can be carried forward. Credit balances represent amounts owed and can be negative for a credit.',
      'Card spending includes classified purchases, fees and interest, less refunds. Payments, statement credits, transfers and entries awaiting review are excluded from spending.',
      'Transaction coverage is based on imported rows and may be incomplete. A missing month, missing balance or null amount is unknown.',
      ...(depositRowsInRange.length ? ['Deposit spending contains only purchases and refunds selected during import. Combined spending adds those entries to recorded card spending.'] : [])
    ],
    monthly, selected_period_card_spending: spendingTotals(cardRowsInRange),
    ...(depositRowsInRange.length && { selected_period_deposit_spending: spendingTotals(depositRowsInRange), selected_period_combined_spending: spendingTotals(inRange) }),
    card_coverage: [...cardMonths].sort(([a], [b]) => a.localeCompare(b)).map(([key, ids]) => ({ month: key, cards_with_rows: ids.size }))
  };
  const inputs = Object.fromEntries(contextKeys.filter(key => Number.isFinite(context[key]) && context[key] >= 0)
    .map(key => [key, round(context[key])]));
  if (Object.keys(inputs).length) reported.planning_inputs = inputs;
  if (details) {
    const totals = new Map();
    const accountRows = new Map();
    for (const row of inRange) {
      if (!accountRows.has(row.accountId)) accountRows.set(row.accountId, []);
      accountRows.get(row.accountId).push(row);
    }
    reported.anonymous_accounts = accounts.map(account => {
      const count = (totals.get(account.type) ?? 0) + 1;
      totals.set(account.type, count);
      const row = latest.get(account.id);
      return {
        label: `${account.type} ${count}`, type: account.type,
        balance: round(row?.balance), balance_month: month(row?.date),
        ...(account.type === 'cd' && { maturity_month: month(account.maturityDate) }),
        ...(account.type === 'credit' && {
          apr_percent: account.apr ?? null, credit_limit: round(account.creditLimit), minimum_payment: round(account.minimumPayment),
          spending: spendingTotals(accountRows.get(account.id) ?? [])
        }),
        ...(account.type !== 'credit' && accountRows.has(account.id) && { selected_spending: spendingTotals(accountRows.get(account.id)) })
      };
    });
  }
  return reported;
}
