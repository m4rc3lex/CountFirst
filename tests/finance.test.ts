import { describe, expect, it } from 'vitest';
import {
  accountBalance,
  accountBalanceAtDate,
  accountBalanceInBase,
  budgetSpent,
  categoryDescendants,
  debtPaid,
  debtRemaining,
  goalProgress,
  monthTotals,
  netWorth,
  savingsRate,
  spendingByCategory,
  totalsForRange,
  txSignedAmount,
} from '../src/lib/finance';
import { convertAmount } from '../src/lib/money';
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
} from '../src/types';

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 'acc',
  name: 'Cuenta',
  type: 'bank',
  currency: 'EUR',
  initialBalance: 1000,
  color: '#6366f1',
  icon: 'landmark',
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const tx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: Math.random().toString(36).slice(2),
  date: '2026-01-10',
  accountId: 'acc',
  kind: 'expense',
  amount: 10,
  categoryId: null,
  payee: '',
  notes: '',
  tags: [],
  createdAt: '2026-01-10T00:00:00.000Z',
  updatedAt: '2026-01-10T00:00:00.000Z',
  ...overrides,
});

const category = (overrides: Partial<Category> = {}): Category => ({
  id: 'cat',
  name: 'Categoría',
  kind: 'expense',
  parentId: null,
  color: '#f97316',
  icon: 'tag',
  order: 0,
  ...overrides,
});

describe('balances', () => {
  it('signs transactions by kind', () => {
    expect(txSignedAmount(tx({ kind: 'income' }))).toBe(10);
    expect(txSignedAmount(tx({ kind: 'expense' }))).toBe(-10);
    expect(txSignedAmount(tx({ kind: 'transfer', transferDirection: 'in' }))).toBe(10);
    expect(txSignedAmount(tx({ kind: 'transfer', transferDirection: 'out' }))).toBe(-10);
  });

  it('computes account balances including transfers and fees', () => {
    const transactions = [
      tx({ kind: 'income', amount: 2000 }),
      tx({ kind: 'expense', amount: 300 }),
      tx({ kind: 'transfer', amount: 500, transferDirection: 'out' }),
      tx({ kind: 'transfer', amount: 120, transferDirection: 'in' }),
    ];
    expect(accountBalance(account(), transactions)).toBe(1000 + 2000 - 300 - 500 + 120);
  });

  it('filters balances by date', () => {
    const transactions = [
      tx({ date: '2026-01-05', kind: 'expense', amount: 50 }),
      tx({ date: '2026-02-05', kind: 'expense', amount: 80 }),
    ];
    expect(accountBalanceAtDate(account(), transactions, '2026-01-31')).toBe(950);
    expect(accountBalanceAtDate(account(), transactions, '2026-02-28')).toBe(870);
  });

  it('converts balances to the base currency', () => {
    const usd = account({ id: 'usd', currency: 'USD', initialBalance: 100 });
    const rates: ExchangeRate[] = [
      { id: 'r1', date: '2026-01-01', from: 'USD', to: 'EUR', rate: 0.9 },
    ];
    expect(accountBalanceInBase(usd, [], rates, 'EUR')).toBeCloseTo(90, 6);
    expect(
      netWorth([account({ initialBalance: 1000 }), usd], [], rates, 'EUR'),
    ).toBeCloseTo(1090, 6);
    expect(convertAmount(100, 'USD', 'EUR', rates, 'EUR')).toBeCloseTo(90, 6);
  });
});

describe('totals', () => {
  const accounts = [account()];
  const transactions = [
    tx({ date: '2026-01-01', kind: 'income', amount: 2000 }),
    tx({ date: '2026-01-10', kind: 'expense', amount: 500 }),
    tx({ date: '2026-01-20', kind: 'transfer', amount: 300, transferDirection: 'out' }),
    tx({ date: '2026-02-01', kind: 'expense', amount: 200 }),
  ];

  it('excludes transfers from income/expense totals', () => {
    const totals = totalsForRange(transactions, accounts, [], 'EUR', '2026-01-01', '2026-01-31');
    expect(totals).toEqual({ income: 2000, expense: 500, net: 1500 });
  });

  it('computes month totals', () => {
    expect(monthTotals(transactions, accounts, [], 'EUR', '2026-02')).toEqual({
      income: 0,
      expense: 200,
      net: -200,
    });
  });

  it('converts mixed-currency income with a rate recorded after the transaction', () => {
    const cup = account({ id: 'cup', currency: 'CUP', initialBalance: 0 });
    const usd = account({ id: 'usd', currency: 'USD', initialBalance: 0 });
    const rates: ExchangeRate[] = [
      { id: 'r1', date: '2026-12-10', from: 'USD', to: 'CUP', rate: 980 },
    ];
    const mixed = [
      tx({ accountId: 'cup', date: '2026-12-05', kind: 'income', amount: 5000 }),
      tx({ accountId: 'usd', date: '2026-12-01', kind: 'income', amount: 40 }),
    ];
    const totals = totalsForRange(mixed, [cup, usd], rates, 'CUP', '2026-12-01', '2026-12-31');
    expect(totals.income).toBeCloseTo(5000 + 40 * 980, 6);
  });

  it('computes savings rate safely', () => {
    expect(savingsRate({ income: 1000, expense: 400, net: 600 })).toBeCloseTo(0.6);
    expect(savingsRate({ income: 0, expense: 100, net: -100 })).toBe(0);
  });
});

describe('categories and budgets', () => {
  const categories = [
    category({ id: 'food', name: 'Alimentación' }),
    category({ id: 'market', name: 'Supermercado', parentId: 'food' }),
    category({ id: 'rent', name: 'Vivienda' }),
  ];
  const accounts = [account()];

  it('lists descendants including the category itself', () => {
    expect(categoryDescendants(categories, 'food').sort()).toEqual(['food', 'market']);
    expect(categoryDescendants(categories, 'rent')).toEqual(['rent']);
  });

  it('aggregates spending by category', () => {
    const transactions = [
      tx({ categoryId: 'market', amount: 100 }),
      tx({ categoryId: 'food', amount: 50 }),
      tx({ categoryId: 'rent', amount: 700 }),
      tx({ categoryId: null, amount: 20 }),
      tx({ kind: 'income', categoryId: 'food', amount: 999 }),
    ];
    const map = spendingByCategory(
      transactions,
      accounts,
      [],
      'EUR',
      '2026-01-01',
      '2026-01-31',
    );
    expect(map.get('market')).toBe(100);
    expect(map.get('food')).toBe(50);
    expect(map.get('rent')).toBe(700);
    expect(map.get('uncategorized')).toBe(20);
  });

  it('counts descendants for budgets', () => {
    const budget: Budget = {
      id: 'b1',
      month: '2026-01',
      categoryId: 'food',
      limit: 200,
      rollover: false,
    };
    const transactions = [
      tx({ categoryId: 'market', amount: 80 }),
      tx({ categoryId: 'food', amount: 40 }),
      tx({ categoryId: 'rent', amount: 700 }),
    ];
    expect(
      budgetSpent(budget, transactions, accounts, [], 'EUR', categories),
    ).toBe(120);
  });
});

describe('goals and debts', () => {
  it('sums goal contributions', () => {
    const goal: Goal = {
      id: 'g1',
      name: 'Viaje',
      targetAmount: 1000,
      currency: 'EUR',
      accountId: null,
      deadline: null,
      color: '#10b981',
      icon: 'target',
      archived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const contributions: GoalContribution[] = [
      { id: 'c1', goalId: 'g1', date: '2026-01-01', amount: 200, note: '' },
      { id: 'c2', goalId: 'g1', date: '2026-02-01', amount: 300, note: '' },
      { id: 'c3', goalId: 'other', date: '2026-02-01', amount: 999, note: '' },
    ];
    expect(goalProgress(goal, contributions)).toBe(500);
  });

  it('computes debt paid and remaining', () => {
    const debt: Debt = {
      id: 'd1',
      type: 'debt',
      counterparty: 'Banco',
      principal: 1000,
      currency: 'EUR',
      interestRate: 5,
      startDate: '2026-01-01',
      dueDate: null,
      accountId: null,
      notes: '',
      status: 'open',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const payments: DebtPayment[] = [
      { id: 'p1', debtId: 'd1', date: '2026-02-01', amount: 250, note: '', transactionId: null },
      { id: 'p2', debtId: 'd1', date: '2026-03-01', amount: 100, note: '', transactionId: null },
      { id: 'p3', debtId: 'other', date: '2026-03-01', amount: 999, note: '', transactionId: null },
    ];
    expect(debtPaid(debt, payments)).toBe(350);
    expect(debtRemaining(debt, payments)).toBe(650);
  });
});
