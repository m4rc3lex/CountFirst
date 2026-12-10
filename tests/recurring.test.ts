import { describe, expect, it } from 'vitest';
import {
  advanceDate,
  advancePast,
  dueDates,
  frequencyLabel,
  pendingRecurring,
} from '../src/lib/recurring';
import type { RecurringRule } from '../src/types';

const rule = (overrides: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1',
  name: 'Alquiler',
  kind: 'expense',
  amount: 700,
  accountId: 'acc',
  toAccountId: null,
  toAmount: null,
  categoryId: null,
  payee: '',
  notes: '',
  tags: [],
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-15',
  endDate: null,
  nextDate: '2026-01-15',
  lastPostedDate: null,
  autoPost: true,
  active: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('advanceDate', () => {
  it('advances by frequency and interval', () => {
    expect(advanceDate('2026-01-15', 'daily')).toBe('2026-01-16');
    expect(advanceDate('2026-01-15', 'weekly')).toBe('2026-01-22');
    expect(advanceDate('2026-01-15', 'biweekly')).toBe('2026-01-29');
    expect(advanceDate('2026-01-15', 'monthly')).toBe('2026-02-15');
    expect(advanceDate('2026-01-15', 'quarterly')).toBe('2026-04-15');
    expect(advanceDate('2026-01-15', 'yearly')).toBe('2027-01-15');
    expect(advanceDate('2026-01-15', 'monthly', 3)).toBe('2026-04-15');
  });

  it('clamps month ends like date-fns', () => {
    expect(advanceDate('2026-01-31', 'monthly')).toBe('2026-02-28');
  });
});

describe('dueDates', () => {
  it('returns every pending date up to the limit', () => {
    expect(dueDates(rule(), '2026-03-20')).toEqual([
      '2026-01-15',
      '2026-02-15',
      '2026-03-15',
    ]);
  });

  it('stops at the rule end date', () => {
    expect(dueDates(rule({ endDate: '2026-02-28' }), '2026-06-01')).toEqual([
      '2026-01-15',
      '2026-02-15',
    ]);
  });

  it('returns nothing for inactive rules or future dates', () => {
    expect(dueDates(rule({ active: false }), '2026-03-01')).toEqual([]);
    expect(dueDates(rule(), '2026-01-14')).toEqual([]);
  });
});

describe('advancePast', () => {
  it('moves nextDate beyond the given date', () => {
    expect(advancePast(rule(), '2026-03-20')).toBe('2026-04-15');
    expect(advancePast(rule(), '2026-01-14')).toBe('2026-01-15');
  });
});

describe('pendingRecurring', () => {
  it('detects pending rules', () => {
    expect(pendingRecurring(rule(), '2026-01-15')).toBe(true);
    expect(pendingRecurring(rule(), '2026-01-14')).toBe(false);
    expect(pendingRecurring(rule({ active: false }), '2026-02-01')).toBe(false);
    expect(pendingRecurring(rule({ endDate: '2026-01-10' }), '2026-02-01')).toBe(false);
  });
});

describe('frequencyLabel', () => {
  it('returns Spanish labels', () => {
    expect(frequencyLabel('monthly')).toBe('mensual');
    expect(frequencyLabel('daily')).toBe('diario');
  });
});
