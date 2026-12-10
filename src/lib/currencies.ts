export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2 },
  { code: 'USD', name: 'Dólar estadounidense', symbol: '$', decimals: 2 },
  { code: 'GBP', name: 'Libra esterlina', symbol: '£', decimals: 2 },
  { code: 'CHF', name: 'Franco suizo', symbol: 'CHF', decimals: 2 },
  { code: 'JPY', name: 'Yen japonés', symbol: '¥', decimals: 0 },
  { code: 'CAD', name: 'Dólar canadiense', symbol: 'CA$', decimals: 2 },
  { code: 'AUD', name: 'Dólar australiano', symbol: 'A$', decimals: 2 },
  { code: 'MXN', name: 'Peso mexicano', symbol: 'MX$', decimals: 2 },
  { code: 'ARS', name: 'Peso argentino', symbol: 'AR$', decimals: 2 },
  { code: 'CLP', name: 'Peso chileno', symbol: 'CL$', decimals: 0 },
  { code: 'COP', name: 'Peso colombiano', symbol: 'CO$', decimals: 0 },
  { code: 'CUP', name: 'Peso cubano', symbol: 'CUP', decimals: 2 },
  { code: 'BRL', name: 'Real brasileño', symbol: 'R$', decimals: 2 },
  { code: 'PEN', name: 'Sol peruano', symbol: 'S/', decimals: 2 },
  { code: 'UYU', name: 'Peso uruguayo', symbol: '$U', decimals: 2 },
  { code: 'CNY', name: 'Yuan chino', symbol: '¥', decimals: 2 },
  { code: 'INR', name: 'Rupia india', symbol: '₹', decimals: 2 },
  { code: 'SEK', name: 'Corona sueca', symbol: 'kr', decimals: 2 },
  { code: 'NOK', name: 'Corona noruega', symbol: 'kr', decimals: 2 },
  { code: 'DKK', name: 'Corona danesa', symbol: 'kr', decimals: 2 },
  { code: 'PLN', name: 'Zloty polaco', symbol: 'zł', decimals: 2 },
  { code: 'CZK', name: 'Corona checa', symbol: 'Kč', decimals: 2 },
  { code: 'TRY', name: 'Lira turca', symbol: '₺', decimals: 2 },
  { code: 'ZAR', name: 'Rand sudafricano', symbol: 'R', decimals: 2 },
  { code: 'AED', name: 'Dirham emiratí', symbol: 'AED', decimals: 2 },
];

import { getActiveLocaleTag } from './dates';

export const CURRENCY_MAP: Record<string, CurrencyInfo> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c]),
);

/** Currency name in the active (or given) locale, via Intl when available. */
export function currencyName(code: string, locale?: string): string {
  const fallback = currencyInfo(code).name;
  if (typeof Intl === 'undefined' || typeof Intl.DisplayNames !== 'function') return fallback;
  try {
    const display = new Intl.DisplayNames([locale ?? getActiveLocaleTag()], {
      type: 'currency',
      style: 'long',
    });
    return display.of(code) ?? fallback;
  } catch {
    return fallback;
  }
}

export function currencyInfo(code: string): CurrencyInfo {
  return (
    CURRENCY_MAP[code] ?? {
      code,
      name: code,
      symbol: code,
      decimals: 2,
    }
  );
}

export const COLOR_PALETTE = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#64748b',
];
