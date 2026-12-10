import { describe, expect, it } from 'vitest';
import {
  detectDelimiter,
  escapeCsv,
  guessColumns,
  looksLikeHeader,
  parseCsv,
  parseLooseAmount,
  parseLooseDate,
  previewCsvImport,
  txSignature,
} from '../src/lib/csv';

describe('parseCsv', () => {
  it('parses comma separated values with quotes and escaped quotes', () => {
    const text = 'Fecha,Importe,Concepto\n2026-01-01,-12.5,"Café, leche"\n2026-01-02,100,"Dijo ""hola"""';
    expect(parseCsv(text)).toEqual([
      ['Fecha', 'Importe', 'Concepto'],
      ['2026-01-01', '-12.5', 'Café, leche'],
      ['2026-01-02', '100', 'Dijo "hola"'],
    ]);
  });

  it('parses semicolon and tab separated values', () => {
    expect(parseCsv('a;b;c\n1;2;3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('handles CRLF and blank lines', () => {
    expect(parseCsv('a,b\r\n1,2\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('detects the delimiter', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('a,b,c')).toBe(',');
  });
});

describe('parseLooseDate', () => {
  it('parses ISO and Spanish formats', () => {
    expect(parseLooseDate('2026-03-09')).toBe('2026-03-09');
    expect(parseLooseDate('09/03/2026')).toBe('2026-03-09');
    expect(parseLooseDate('9-3-2026')).toBe('2026-03-09');
    expect(parseLooseDate('09.03.2026')).toBe('2026-03-09');
    expect(parseLooseDate('09/03/26')).toBe('2026-03-09');
  });

  it('rejects impossible dates', () => {
    expect(parseLooseDate('32/01/2026')).toBeNull();
    expect(parseLooseDate('')).toBeNull();
    expect(parseLooseDate('hola')).toBeNull();
  });
});

describe('parseLooseAmount', () => {
  it('parses amounts with symbols and both decimal styles', () => {
    expect(parseLooseAmount('-45,90 €')).toBe(-45.9);
    expect(parseLooseAmount('1.234,56')).toBe(1234.56);
    expect(parseLooseAmount('1,234.56')).toBe(1234.56);
    expect(parseLooseAmount('(120,00)')).toBe(-120);
    expect(parseLooseAmount('')).toBeNull();
  });
});

describe('header helpers', () => {
  it('recognises header rows', () => {
    expect(looksLikeHeader(['Fecha', 'Importe', 'Concepto'])).toBe(true);
    expect(looksLikeHeader(['2026-01-01', '-12', 'Café'])).toBe(false);
  });

  it('guesses date, amount and description columns', () => {
    const guess = guessColumns(['Fecha', 'Importe', 'Concepto']);
    expect(guess.dateCol).toBe(0);
    expect(guess.amountCol).toBe(1);
    expect(guess.descriptionCol).toBe(2);
  });
});

describe('previewCsvImport', () => {
  const rows = [
    ['Fecha', 'Importe', 'Concepto'],
    ['2026-01-01', '-12,50', 'Café'],
    ['2026-01-02', '1500', 'Nómina'],
    ['no-date', '-5', 'Error'],
  ];
  const mapping = {
    hasHeader: true,
    dateCol: 0,
    amountCol: 1,
    debitCol: -1,
    creditCol: -1,
    descriptionCol: 2,
    payeeCol: -1,
    invertSign: false,
    defaultKind: 'auto' as const,
  };

  it('maps rows to income/expense previews', () => {
    const preview = previewCsvImport(rows, mapping, 'EUR');
    expect(preview[0]).toMatchObject({ date: '2026-01-01', amount: 12.5, kind: 'expense' });
    expect(preview[1]).toMatchObject({ date: '2026-01-02', amount: 1500, kind: 'income' });
    expect(preview[2].error).toBe('Fecha no válida');
  });

  it('supports separate debit and credit columns', () => {
    const separate = [
      ['Fecha', 'Cargo', 'Abono', 'Concepto'],
      ['2026-01-01', '25,00', '', 'Compra'],
      ['2026-01-02', '', '100,00', 'Devolución'],
    ];
    const preview = previewCsvImport(
      separate,
      {
        ...mapping,
        amountCol: -1,
        debitCol: 1,
        creditCol: 2,
      },
      'EUR',
    );
    expect(preview[0]).toMatchObject({ amount: 25, kind: 'expense' });
    expect(preview[1]).toMatchObject({ amount: 100, kind: 'income' });
  });

  it('can invert signs and force a kind', () => {
    const preview = previewCsvImport(
      rows,
      { ...mapping, invertSign: true, defaultKind: 'income' },
      'EUR',
    );
    expect(preview[0].kind).toBe('income');
    expect(preview[1].kind).toBe('income');
  });
});

describe('csv helpers', () => {
  it('escapes values', () => {
    expect(escapeCsv('hola')).toBe('hola');
    expect(escapeCsv('a,b')).toBe('"a,b"');
    expect(escapeCsv('dijo "hola"')).toBe('"dijo ""hola"""');
  });

  it('builds stable transaction signatures', () => {
    expect(txSignature('2026-01-01', 12.5, ' Café ', ' Nota ')).toBe(
      txSignature('2026-01-01', 12.5, 'café', 'nota'),
    );
  });
});
