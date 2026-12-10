import { describe, expect, it } from 'vitest';
import {
  convertAmount,
  formatMoney,
  formatNumber,
  formatPercent,
  hasRateFor,
  parseAmount,
  rateBetween,
  toAmountInput,
} from '../src/lib/money';
import { currencyInfo } from '../src/lib/currencies';
import type { ExchangeRate } from '../src/types';

const rate = (from: string, to: string, value: number, date = '2026-01-01'): ExchangeRate => ({
  id: `${from}-${to}-${date}`,
  from,
  to,
  rate: value,
  date,
});

describe('parseAmount', () => {
  it('parses Spanish and English formats', () => {
    expect(parseAmount('1.234,56')).toBe(1234.56);
    expect(parseAmount('1,234.56')).toBe(1234.56);
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('1.000')).toBe(1000);
  });

  it('handles symbols, spaces and signs', () => {
    expect(parseAmount('  -45,90 € ')).toBe(-45.9);
    expect(parseAmount('(120,00)')).toBe(-120);
    expect(parseAmount('+300')).toBe(300);
    expect(parseAmount('1 234,56')).toBe(1234.56);
  });

  it('returns null for empty or invalid values', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('--')).toBeNull();
  });

  it('passes through finite numbers', () => {
    expect(parseAmount(12.75)).toBe(12.75);
    expect(parseAmount(Number.NaN)).toBeNull();
  });
});

describe('toAmountInput', () => {
  it('formats plain decimal input', () => {
    expect(toAmountInput(1234.5)).toBe('1234.5');
    expect(toAmountInput(null)).toBe('');
    expect(toAmountInput(0.125)).toBe('0.13');
  });
});

describe('formatting', () => {
  it('formats currency, numbers and percent for es-ES', () => {
    expect(formatMoney(1234.56, 'EUR')).toContain('234,56');
    expect(formatNumber(12345.567, 2)).toBe('12.345,57');
    expect(formatPercent(0.256, 1)).toContain('25,6');
  });

  it('formats compact values and signed values', () => {
    expect(formatMoney(15000, 'EUR', { compact: true })).toMatch(/15/);
    expect(formatMoney(10, 'EUR', { signed: true }).startsWith('+')).toBe(true);
    expect(formatMoney(-10, 'EUR', { signed: true }).startsWith('-')).toBe(true);
  });

  it('includes and formats the Cuban peso', () => {
    expect(currencyInfo('CUP')).toEqual({
      code: 'CUP',
      name: 'Peso cubano',
      symbol: 'CUP',
      decimals: 2,
    });
    const formatted = formatMoney(1234.5, 'CUP');
    expect(formatted).toContain('1234,50');
    expect(formatted).toContain('CUP');
  });
});

describe('exchange rates', () => {
  const rates: ExchangeRate[] = [
    rate('USD', 'EUR', 0.9, '2026-01-01'),
    rate('USD', 'EUR', 0.92, '2026-02-01'),
    rate('GBP', 'EUR', 1.15, '2026-01-01'),
  ];

  it('returns 1 for the same currency', () => {
    expect(rateBetween('EUR', 'EUR', rates, 'EUR')).toBe(1);
  });

  it('uses the latest rate on or before the date', () => {
    expect(rateBetween('USD', 'EUR', rates, 'EUR', '2026-01-15')).toBe(0.9);
    expect(rateBetween('USD', 'EUR', rates, 'EUR', '2026-03-01')).toBe(0.92);
  });

  it('falls back to the nearest future rate for older amounts', () => {
    const future = [rate('USD', 'EUR', 0.9, '2026-02-01')];
    expect(rateBetween('USD', 'EUR', future, 'EUR', '2026-01-15')).toBe(0.9);
    expect(convertAmount(40, 'USD', 'EUR', future, 'EUR', '2026-01-15')).toBeCloseTo(36, 6);
  });

  it('computes the inverse when only one direction exists', () => {
    const inverse = rateBetween('EUR', 'USD', rates, 'EUR', '2026-01-01');
    expect(inverse).toBeCloseTo(1 / 0.9, 6);
  });

  it('crosses through the base currency', () => {
    const gbpToUsd = rateBetween('GBP', 'USD', rates, 'EUR', '2026-02-01');
    expect(gbpToUsd).toBeCloseTo(1.15 / 0.92, 6);
  });

  it('returns null when no rate is available', () => {
    expect(rateBetween('JPY', 'EUR', rates, 'EUR')).toBeNull();
    expect(hasRateFor('JPY', 'EUR', rates, 'EUR')).toBe(false);
  });

  it('converts amounts and falls back to 1:1 without a rate', () => {
    expect(convertAmount(100, 'USD', 'EUR', rates, 'EUR', '2026-02-10')).toBeCloseTo(92, 6);
    expect(convertAmount(50, 'JPY', 'EUR', rates, 'EUR')).toBe(50);
  });
});
