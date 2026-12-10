import { addDays, addMonths, addWeeks, addYears, format, parseISO } from 'date-fns';
import type { Frequency, RecurringRule } from '../types';
import { todayISO } from './dates';
import { tActive } from '../i18n';

export const FREQUENCY_OPTIONS: { value: Frequency; labelKey: string; shortKey: string }[] = [
  { value: 'daily', labelKey: 'frequency.daily', shortKey: 'frequency.dailyShort' },
  { value: 'weekly', labelKey: 'frequency.weekly', shortKey: 'frequency.weeklyShort' },
  { value: 'biweekly', labelKey: 'frequency.biweekly', shortKey: 'frequency.biweeklyShort' },
  { value: 'monthly', labelKey: 'frequency.monthly', shortKey: 'frequency.monthlyShort' },
  { value: 'quarterly', labelKey: 'frequency.quarterly', shortKey: 'frequency.quarterlyShort' },
  { value: 'yearly', labelKey: 'frequency.yearly', shortKey: 'frequency.yearlyShort' },
];

export function frequencyLabel(frequency: Frequency): string {
  const option = FREQUENCY_OPTIONS.find((f) => f.value === frequency);
  return option ? tActive(option.shortKey) : frequency;
}

export function advanceDate(iso: string, frequency: Frequency, interval = 1): string {
  const date = parseISO(iso);
  const n = Math.max(1, interval);
  let next: Date;
  switch (frequency) {
    case 'daily':
      next = addDays(date, n);
      break;
    case 'weekly':
      next = addWeeks(date, n);
      break;
    case 'biweekly':
      next = addWeeks(date, 2 * n);
      break;
    case 'monthly':
      next = addMonths(date, n);
      break;
    case 'quarterly':
      next = addMonths(date, 3 * n);
      break;
    case 'yearly':
      next = addYears(date, n);
      break;
    default:
      next = addMonths(date, n);
  }
  return format(next, 'yyyy-MM-dd');
}

/** Dates from `nextDate` up to and including `until` (defaults to today). */
export function dueDates(rule: RecurringRule, until = todayISO()): string[] {
  if (!rule.active) return [];
  const dates: string[] = [];
  let cursor = rule.nextDate;
  let guard = 0;
  while (cursor <= until && guard < 1000) {
    if (!rule.endDate || cursor <= rule.endDate) dates.push(cursor);
    cursor = advanceDate(cursor, rule.frequency, rule.interval);
    guard += 1;
  }
  return dates;
}

/** Moves `nextDate` past `until`, respecting the rule's end date. */
export function advancePast(rule: RecurringRule, until: string): string {
  let cursor = rule.nextDate;
  let guard = 0;
  while (cursor <= until && guard < 1000) {
    cursor = advanceDate(cursor, rule.frequency, rule.interval);
    guard += 1;
  }
  return cursor;
}

export function pendingRecurring(rule: RecurringRule, until = todayISO()): boolean {
  return rule.active && rule.nextDate <= until && (!rule.endDate || rule.nextDate <= rule.endDate);
}
