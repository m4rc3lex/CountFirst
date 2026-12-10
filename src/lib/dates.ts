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
import { es } from 'date-fns/locale';

export const LOCALE = es;

export function isoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function parseISODate(iso: string): Date {
  return parseISO(iso);
}

export function formatDate(iso: string, pattern = "d 'de' MMM yyyy"): string {
  if (!iso) return '';
  return format(parseISO(iso), pattern, { locale: LOCALE });
}

export function formatDateShort(iso: string): string {
  return formatDate(iso, 'd MMM');
}

export function formatDateLong(iso: string): string {
  return formatDate(iso, "EEEE, d 'de' MMMM 'de' yyyy");
}

export function formatWeekday(iso: string): string {
  return formatDate(iso, 'EEEE');
}

export function monthKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM');
}

export function monthKeyFromISO(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string, pattern = "MMMM 'de' yyyy"): string {
  const d = parseISO(`${key}-01`);
  const label = format(d, pattern, { locale: LOCALE });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function monthShortLabel(key: string): string {
  return format(parseISO(`${key}-01`), 'MMM yy', { locale: LOCALE });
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

export const WEEKDAY_LABELS: Record<0 | 1, string[]> = {
  0: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  1: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
};

export { isToday, isSameMonth, startOfMonth, endOfMonth, differenceInCalendarDays, differenceInCalendarMonths };
