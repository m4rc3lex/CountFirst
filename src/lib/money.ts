import { currencyInfo } from './currencies';
import { getActiveLocaleTag } from './dates';
import type { ExchangeRate } from '../types';

export function formatMoney(
  value: number,
  currency: string,
  options: {
    locale?: string;
    signed?: boolean;
    compact?: boolean;
    decimals?: number;
    showSymbol?: boolean;
  } = {},
): string {
  const { locale = getActiveLocaleTag(), signed = false, compact = false, decimals, showSymbol = true } = options;
  const info = currencyInfo(currency);
  if (compact && Math.abs(value) >= 10_000) {
    return new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
      style: showSymbol ? 'currency' : 'decimal',
      currency,
    }).format(value);
  }
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals ?? info.decimals,
    maximumFractionDigits: decimals ?? info.decimals,
    style: showSymbol ? 'currency' : 'decimal',
    currency,
  }).format(value);
  if (signed && value > 0) return `+${formatted}`;
  return formatted;
}

export function formatNumber(value: number, decimals = 2, locale = getActiveLocaleTag()): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 0, locale = getActiveLocaleTag()): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Parses user input like "1.234,56", "1,234.56", "12,5", "$ 1 000". */
export function parseAmount(input: string | number): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  let text = input.trim();
  if (!text) return null;
  text = text.replace(/\s/g, '').replace(/[^0-9.,\-+()]/g, '');
  if (!text) return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  if (text.startsWith('-')) {
    negative = true;
    text = text.slice(1);
  }
  if (text.startsWith('+')) text = text.slice(1);

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else {
      text = text.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const parts = text.split(',');
    if (parts.length > 2) {
      text = text.replace(/,/g, '');
    } else {
      text = text.replace(',', '.');
    }
  } else if (lastDot > -1) {
    const parts = text.split('.');
    if (parts.length > 2) text = text.replace(/\./g, '');
    else if (parts[1]?.length === 3 && parts[0].length <= 3) {
      // "1.234" is far more likely thousands than 1.234 units
      text = text.replace(/\./g, '');
    }
  }
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

/** Formats a number for the raw decimal input (dot as decimal separator, no grouping). */
export function toAmountInput(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return String(Math.round(value * 100) / 100);
}

function latestRate(
  from: string,
  to: string,
  rates: ExchangeRate[],
  date?: string,
): number | null {
  let best: ExchangeRate | null = null;
  let next: ExchangeRate | null = null;
  for (const r of rates) {
    if (r.from !== from || r.to !== to) continue;
    if (date && r.date > date) {
      if (!next || r.date < next.date) next = r;
      continue;
    }
    if (!best || r.date > best.date) best = r;
  }
  const chosen = best ?? next;
  return chosen ? chosen.rate : null;
}

export function rateBetween(
  from: string,
  to: string,
  rates: ExchangeRate[],
  base: string,
  date?: string,
): number | null {
  if (from === to) return 1;
  const direct = latestRate(from, to, rates, date);
  if (direct !== null && direct > 0) return direct;
  const inverse = latestRate(to, from, rates, date);
  if (inverse !== null && inverse > 0) return 1 / inverse;
  if (base !== from && base !== to) {
    const fromBase = rateBetween(from, base, rates, base, date);
    const baseTo = rateBetween(base, to, rates, base, date);
    if (fromBase && baseTo) return fromBase * baseTo;
  }
  return null;
}

export function convertAmount(
  amount: number,
  from: string,
  to: string,
  rates: ExchangeRate[],
  base: string,
  date?: string,
): number {
  if (from === to) return amount;
  const rate = rateBetween(from, to, rates, base, date);
  return rate === null ? amount : amount * rate;
}

export function hasRateFor(
  from: string,
  to: string,
  rates: ExchangeRate[],
  base: string,
  date?: string,
): boolean {
  return rateBetween(from, to, rates, base, date) !== null;
}
