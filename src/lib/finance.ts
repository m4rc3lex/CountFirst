import type {
  Account,
  Budget,
  Category,
  Debt,
  DebtPayment,
  ExchangeRate,
  Goal,
  GoalContribution,
  Transaction,
} from '../types';
import { convertAmount } from './money';
import { monthEndISO, monthStartISO } from './dates';
import { t } from '../i18n';
import { tActive } from '../i18n';


export function txSignedAmount(tx: Transaction): number {
  if (tx.kind === 'income') return tx.amount;
  if (tx.kind === 'expense') return -tx.amount;
  return tx.transferDirection === 'in' ? tx.amount : -tx.amount;
}

export function accountBalance(account: Account, transactions: Transaction[]): number {
  let balance = account.initialBalance;
  for (const tx of transactions) {
    if (tx.accountId === account.id) balance += txSignedAmount(tx);
  }
  return balance;
}

export function accountBalanceAtDate(
  account: Account,
  transactions: Transaction[],
  date: string,
): number {
  let balance = account.initialBalance;
  for (const tx of transactions) {
    if (tx.accountId === account.id && tx.date <= date) balance += txSignedAmount(tx);
  }
  return balance;
}

export function accountsById(accounts: Account[]): Map<string, Account> {
  return new Map(accounts.map((a) => [a.id, a]));
}

export function accountBalanceInBase(
  account: Account,
  transactions: Transaction[],
  rates: ExchangeRate[],
  base: string,
  date?: string,
): number {
  const native = date
    ? accountBalanceAtDate(account, transactions, date)
    : accountBalance(account, transactions);
  return convertAmount(native, account.currency, base, rates, base, date);
}

export function netWorth(
  accounts: Account[],
  transactions: Transaction[],
  rates: ExchangeRate[],
  base: string,
  date?: string,
): number {
  return accounts.reduce(
    (sum, account) => sum + accountBalanceInBase(account, transactions, rates, base, date),
    0,
  );
}

export interface Totals {
  income: number;
  expense: number;
  net: number;
}

export function totalsForRange(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  start: string,
  end: string,
): Totals {
  const map = accountsById(accounts);
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.kind === 'transfer') continue;
    if (tx.date < start || tx.date > end) continue;
    const account = map.get(tx.accountId);
    if (!account) continue;
    const value = convertAmount(tx.amount, account.currency, base, rates, base, tx.date);
    if (tx.kind === 'income') income += value;
    else expense += value;
  }
  return { income, expense, net: income - expense };
}

export function monthTotals(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  month: string,
): Totals {
  return totalsForRange(
    transactions,
    accounts,
    rates,
    base,
    monthStartISO(month),
    monthEndISO(month),
  );
}

export function categoryDescendants(categories: Category[], categoryId: string): string[] {
  const result = new Set<string>([categoryId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of categories) {
      if (c.parentId && result.has(c.parentId) && !result.has(c.id)) {
        result.add(c.id);
        changed = true;
      }
    }
  }
  return [...result];
}

export function spendingByCategory(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  start: string,
  end: string,
): Map<string, number> {
  const map = accountsById(accounts);
  const result = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    if (tx.date < start || tx.date > end) continue;
    const account = map.get(tx.accountId);
    if (!account) continue;
    const value = convertAmount(tx.amount, account.currency, base, rates, base, tx.date);
    const key = tx.categoryId ?? 'uncategorized';
    result.set(key, (result.get(key) ?? 0) + value);
  }
  return result;
}

export function incomeByCategory(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  start: string,
  end: string,
): Map<string, number> {
  const map = accountsById(accounts);
  const result = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'income') continue;
    if (tx.date < start || tx.date > end) continue;
    const account = map.get(tx.accountId);
    if (!account) continue;
    const value = convertAmount(tx.amount, account.currency, base, rates, base, tx.date);
    const key = tx.categoryId ?? 'uncategorized';
    result.set(key, (result.get(key) ?? 0) + value);
  }
  return result;
}

export function budgetSpent(
  budget: Budget,
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  categories: Category[],
): number {
  const ids = new Set(categoryDescendants(categories, budget.categoryId));
  const map = accountsById(accounts);
  const start = monthStartISO(budget.month);
  const end = monthEndISO(budget.month);
  let total = 0;
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || !tx.categoryId || !ids.has(tx.categoryId)) continue;
    if (tx.date < start || tx.date > end) continue;
    const account = map.get(tx.accountId);
    if (!account) continue;
    total += convertAmount(tx.amount, account.currency, base, rates, base, tx.date);
  }
  return total;
}

export interface MonthlyCashflowPoint {
  month: string;
  income: number;
  expense: number;
  net: number;
}

export function monthlyCashflowSeries(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  months: string[],
): MonthlyCashflowPoint[] {
  return months.map((month) => {
    const totals = monthTotals(transactions, accounts, rates, base, month);
    return { month, ...totals };
  });
}

export interface NetWorthPoint {
  month: string;
  value: number;
}

export function netWorthSeries(
  accounts: Account[],
  transactions: Transaction[],
  rates: ExchangeRate[],
  base: string,
  months: string[],
): NetWorthPoint[] {
  return months.map((month) => ({
    month,
    value: netWorth(accounts, transactions, rates, base, monthEndISO(month)),
  }));
}

export function goalProgress(goal: Goal, contributions: GoalContribution[]): number {
  return contributions
    .filter((c) => c.goalId === goal.id)
    .reduce((sum, c) => sum + c.amount, 0);
}

export function debtPaid(debt: Debt, payments: DebtPayment[]): number {
  return payments.filter((p) => p.debtId === debt.id).reduce((sum, p) => sum + p.amount, 0);
}

export function debtRemaining(debt: Debt, payments: DebtPayment[]): number {
  return Math.max(0, debt.principal - debtPaid(debt, payments));
}

export interface CategoryTotal {
  categoryId: string;
  total: number;
}

export function topCategories(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  start: string,
  end: string,
  limit = 8,
): CategoryTotal[] {
  return [...spendingByCategory(transactions, accounts, rates, base, start, end).entries()]
    .map(([categoryId, total]) => ({ categoryId, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function topPayees(
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
  base: string,
  start: string,
  end: string,
  limit = 6,
): { payee: string; total: number }[] {
  const map = accountsById(accounts);
  const result = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    if (tx.date < start || tx.date > end) continue;
    const payee = tx.payee.trim();
    if (!payee) continue;
    const account = map.get(tx.accountId);
    if (!account) continue;
    const value = convertAmount(tx.amount, account.currency, base, rates, base, tx.date);
    result.set(payee, (result.get(payee) ?? 0) + value);
  }
  return [...result.entries()]
    .map(([payee, total]) => ({ payee, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function savingsRate(totals: Totals): number {
  if (totals.income <= 0) return 0;
  return (totals.income - totals.expense) / totals.income;
}

export function categoryPath(categories: Category[], categoryId: string | null): string {
  if (!categoryId) return t('recurringPage.sin-categoria');
  const map = new Map(categories.map((c) => [c.id, c]));
  const parts: string[] = [];
  let current = map.get(categoryId);
  let guard = 0;
  while (current && guard < 10) {
    parts.unshift(current.name);
    current = current.parentId ? map.get(current.parentId) : undefined;
    guard += 1;
  }
  return parts.join(' › ') || tActive('recurringPage.sin-categoria');
}
