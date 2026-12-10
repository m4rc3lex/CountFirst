import {
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { Locale } from 'date-fns';
import { DATE_PATTERNS, dateLocaleFor, languageFromLocale, type DatePatterns, type Language } from '../i18n/config';

let activeLocale: Locale = dateLocaleFor('es-ES');
let activeLocaleTag = 'es-ES';
let activePatterns: DatePatterns = DATE_PATTERNS.es;
let activeLanguage: Language = 'es';

/** Applies the regional locale to all date helpers (month names, week days…). */
export function setActiveDateLocale(localeTag: string): void {
  activeLocaleTag = localeTag;
  activeLocale = dateLocaleFor(localeTag);
  activeLanguage = languageFromLocale(localeTag);
  activePatterns = DATE_PATTERNS[activeLanguage];
}

export function getActiveLocaleTag(): string {
  return activeLocaleTag;
}

export function getActiveDateLocale(): Locale {
  return activeLocale;
}

export function getActiveDateLanguage(): Language {
  return activeLanguage;
}

export function isoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return isoDate(new Date());
}

/** Compares against the local calendar day; never parses "YYYY-MM-DD" as UTC. */
export function isTodayISO(iso: string): boolean {
  return iso === todayISO();
}

export function isYesterdayISO(iso: string): boolean {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return iso === isoDate(yesterday);
}

export function parseISODate(iso: string): Date {
  return parseISO(iso);
}

export function formatDate(iso: string, pattern?: string): string {
  if (!iso) return '';
  const resolved = pattern ?? activePatterns.medium;
  return format(parseISO(iso), resolved, { locale: activeLocale });
}

export function formatDateLong(iso: string): string {
  return formatDate(iso, activePatterns.long);
}

export function formatDateMedium(iso: string): string {
  return formatDate(iso, activePatterns.medium);
}

export function formatDateShort(iso: string): string {
  return formatDate(iso, activePatterns.short);
}

export function formatWeekdayDate(iso: string): string {
  return formatDate(iso, activePatterns.weekdayDate);
}

export function formatDayMonth(iso: string): string {
  return formatDate(iso, activePatterns.dayMonth);
}

export function formatWeekday(iso: string): string {
  return formatDate(iso, activePatterns.weekday);
}

export function monthKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM');
}

export function monthKeyFromISO(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string, pattern?: string): string {
  const d = parseISO(`${key}-01`);
  const label = format(d, pattern ?? activePatterns.month, { locale: activeLocale });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function monthShortLabel(key: string): string {
  return format(parseISO(`${key}-01`), activePatterns.monthShort, { locale: activeLocale });
}

export function monthStartISO(key: string): string {
  return `${key}-01`;
}

export function monthEndISO(key: string): string {
  return format(endOfMonth(parseISO(`${key}-01`)), 'yyyy-MM-dd');
}

export function shiftMonthKey(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return format(date, 'yyyy-MM');
}

export function currentMonthKey(): string {
  return monthKey(new Date());
}

export function recentMonthKeys(count: number, endKey = currentMonthKey()): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) keys.push(shiftMonthKey(endKey, -i));
  return keys;
}

export function rangeForMonth(key: string): { start: string; end: string } {
  return { start: monthStartISO(key), end: monthEndISO(key) };
}

export function isDateInRange(iso: string, start: string, end: string): boolean {
  return iso >= start && iso <= end;
}

export function daysInMonth(key: string): number {
  return parseISO(monthEndISO(key)).getDate();
}

export function calendarWeeks(key: string, weekStartsOn: 0 | 1 = 1): string[][] {
  const first = parseISO(`${key}-01`);
  const start = startOfWeek(first, { weekStartsOn });
  const end = endOfWeek(endOfMonth(first), { weekStartsOn });
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const cells: string[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(isoDate(d));
  }
  const weeks: string[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Narrow weekday initials for the active language, starting on Monday or Sunday. */
export function weekdayInitials(weekStartsOn: 0 | 1): string[] {
  const monday = new Date(2024, 0, 1); // 1 Jan 2024 is a Monday.
  const labels: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    labels.push(format(day, 'EEEEE', { locale: activeLocale }));
  }
  return weekStartsOn === 1 ? labels : [labels[6], ...labels.slice(0, 6)];
}

/** Short weekday names ("lun", "Mon"…) for the active language. */
export function weekdayNames(weekStartsOn: 0 | 1): string[] {
  const monday = new Date(2024, 0, 1);
  const labels: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const label = format(day, 'EEE', { locale: activeLocale });
    labels.push(label.charAt(0).toUpperCase() + label.slice(1));
  }
  return weekStartsOn === 1 ? labels : [labels[6], ...labels.slice(0, 6)];
}

export { isToday, isSameMonth, startOfMonth, endOfMonth, differenceInCalendarDays, differenceInCalendarMonths };
