import type { Account, Category, Tag, Transaction } from '../types';
import { newId } from './id';
import { tActive } from '../i18n';

/** Simple but robust RFC-4180-ish CSV parser. */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const delim = delimiter ?? detectDelimiter(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delim) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char === '\r') {
      // Ignore; \r\n handled by \n, lone \r acts as newline
      if (input[i + 1] !== '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export function detectDelimiter(sample: string): string {
  const firstLines = sample.split(/\r?\n/).slice(0, 5).join('\n');
  const counts: Record<string, number> = {
    ',': (firstLines.match(/,/g) ?? []).length,
    ';': (firstLines.match(/;/g) ?? []).length,
    '\t': (firstLines.match(/\t/g) ?? []).length,
    '|': (firstLines.match(/\|/g) ?? []).length,
  };
  let best = ',';
  for (const [delim, count] of Object.entries(counts)) {
    if (count > counts[best]) best = delim;
  }
  return best;
}

export function looksLikeHeader(row: string[]): boolean {
  if (!row || row.length === 0) return false;
  const dateLike = row.filter((cell) => parseLooseDate(cell) !== null).length;
  const amountLike = row.filter((cell) => parseLooseAmount(cell) !== null).length;
  return dateLike === 0 && amountLike === 0;
}

export function parseLooseDate(input: string): string | null {
  if (!input) return null;
  const text = input.trim();
  if (!text) return null;

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const ymd = text.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
  if (ymd) {
    const [, y, m, d] = ymd;
    return validDate(y, m, d);
  }

  const dmy = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (dmy) {
    let [, a, b, y] = dmy;
    if (y.length === 2) y = `20${y}`;
    const first = Number(a);
    const second = Number(b);
    if (first > 12 && second <= 12) return validDate(y, b, a);
    if (second > 12 && first <= 12) return validDate(y, a, b);
    // Spanish convention: dd/mm/yyyy
    return validDate(y, b, a);
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const iso = parsed.toISOString().slice(0, 10);
    return iso;
  }
  return null;
}

function validDate(year: string, month: string, day: string): string | null {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseLooseAmount(input: string): number | null {
  if (input === null || input === undefined) return null;
  let text = String(input).trim();
  if (!text) return null;
  const negative = /^\(.*\)$/.test(text) || text.trim().startsWith('-');
  text = text
    .replace(/[€$£¥]/g, '')
    .replace(/[A-Za-z]/g, '')
    .replace(/\s/g, '')
    .replace(/[()]/g, '')
    .replace(/-/g, '');
  if (!text) return null;
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) text = text.replace(/\./g, '').replace(',', '.');
    else text = text.replace(/,/g, '');
  } else if (lastComma > -1) {
    const parts = text.split(',');
    text = parts.length > 2 ? text.replace(/,/g, '') : text.replace(',', '.');
  } else if (lastDot > -1) {
    const parts = text.split('.');
    if (parts.length > 2) text = text.replace(/\./g, '');
    else if (parts[1]?.length === 3 && parts[0].length <= 3) text = text.replace(/\./g, '');
  }
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function guessColumns(header: string[]): {
  dateCol: number;
  amountCol: number;
  debitCol: number;
  creditCol: number;
  descriptionCol: number;
  payeeCol: number;
} {
  const result = {
    dateCol: -1,
    amountCol: -1,
    debitCol: -1,
    creditCol: -1,
    descriptionCol: -1,
    payeeCol: -1,
  };
  header.forEach((raw, index) => {
    const h = normalizeHeader(raw);
    if (result.dateCol < 0 && /(fecha|date|dia|data)/.test(h)) result.dateCol = index;
    if (result.amountCol < 0 && /(importe|amount|montant|cantidad|valor|total)\b/.test(h))
      result.amountCol = index;
    if (result.debitCol < 0 && /(debit|cargo|salida|gasto|retirada)/.test(h))
      result.debitCol = index;
    if (result.creditCol < 0 && /(credit|abono|entrada|ingreso|deposito)/.test(h))
      result.creditCol = index;
    if (result.payeeCol < 0 && /(comercio|beneficiario|payee|beneficiaire|establecimiento)/.test(h))
      result.payeeCol = index;
    if (result.descriptionCol < 0 && /(concepto|descripcion|description|detalle|movimiento)/.test(h))
      result.descriptionCol = index;
  });
  if (result.amountCol < 0 && result.debitCol < 0 && result.creditCol < 0) {
    const numeric = header.findIndex((h, i) => i > 0 && /saldo|balance/.test(normalizeHeader(h)));
    if (numeric < 0) result.amountCol = header.length - 1;
  }
  return result;
}

export function escapeCsv(value: string | number): string {
  const text = String(value ?? '');
  if (/[",;\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function transactionsToCsv(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  tags: Tag[],
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const header = [
    'Fecha',
    tActive('common.account'),
    'Tipo',
    'Importe',
    'Moneda',
    tActive('common.category'),
    'Beneficiario',
    tActive('common.description'),
    'Etiquetas',
    'Notas',
  ];
  const lines = [header.map(escapeCsv).join(',')];
  for (const tx of [...transactions].sort((a, b) => a.date.localeCompare(b.date))) {
    const account = accountMap.get(tx.accountId);
    const kindLabel =
      tx.kind === 'income' ? tActive('recurringPage.ingreso') : tx.kind === 'expense' ? tActive('recurringPage.gasto') : 'Transferencia';
    lines.push(
      [
        tx.date,
        account?.name ?? '',
        kindLabel,
        tx.amount.toFixed(2),
        account?.currency ?? '',
        tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? '' : '',
        tx.payee,
        tx.notes,
        tx.tags.map((id) => tagMap.get(id)?.name ?? '').filter(Boolean).join(' | '),
        tx.notes,
      ]
        .map(escapeCsv)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function txSignature(date: string, amount: number, payee: string, notes: string): string {
  return `${date}|${amount.toFixed(2)}|${payee.trim().toLowerCase()}|${notes.trim().toLowerCase()}`;
}

export function previewCsvImport(
  rows: string[][],
  mapping: {
    hasHeader: boolean;
    dateCol: number;
    amountCol: number;
    debitCol: number;
    creditCol: number;
    descriptionCol: number;
    payeeCol: number;
    invertSign: boolean;
    defaultKind: 'auto' | 'expense' | 'income';
  },
  accountCurrency: string,
): {
  date: string;
  amount: number;
  kind: 'income' | 'expense';
  payee: string;
  notes: string;
  error: string | null;
  raw: string[];
}[] {
  const body = mapping.hasHeader ? rows.slice(1) : rows;
  return body.map((raw) => {
    const date = parseLooseDate(raw[mapping.dateCol] ?? '');
    let amount: number | null = null;
    if (mapping.amountCol >= 0) amount = parseLooseAmount(raw[mapping.amountCol] ?? '');
    let debit: number | null = null;
    let credit: number | null = null;
    if (mapping.debitCol >= 0) debit = parseLooseAmount(raw[mapping.debitCol] ?? '');
    if (mapping.creditCol >= 0) credit = parseLooseAmount(raw[mapping.creditCol] ?? '');

    let kind: 'income' | 'expense' = mapping.defaultKind === 'income' ? 'income' : 'expense';
    let value: number | null = null;
    if (amount !== null && amount !== 0) {
      value = Math.abs(amount);
      kind = amount > 0 ? 'income' : 'expense';
      if (mapping.invertSign) kind = kind === 'income' ? 'expense' : 'income';
    } else if (credit !== null && credit !== 0) {
      value = Math.abs(credit);
      kind = mapping.invertSign ? 'expense' : 'income';
    } else if (debit !== null && debit !== 0) {
      value = Math.abs(debit);
      kind = mapping.invertSign ? 'income' : 'expense';
    }
    if (mapping.defaultKind !== 'auto') kind = mapping.defaultKind;

    const payee =
      mapping.payeeCol >= 0
        ? (raw[mapping.payeeCol] ?? '').trim()
        : mapping.descriptionCol >= 0
          ? (raw[mapping.descriptionCol] ?? '').trim()
          : '';
    const notes =
      mapping.descriptionCol >= 0 ? (raw[mapping.descriptionCol] ?? '').trim() : '';

    const error = !date
      ? tActive('lib.fecha-no-valida')
      : value === null || value <= 0
        ? tActive('lib.importe-no-valido')
        : null;

    return {
      date: date ?? '',
      amount: value ?? 0,
      kind,
      payee,
      notes,
      error,
      raw,
    };
  });
}

export function sampleCsvTemplate(): string {
  return [
    tActive('lib.fecha-importe-beneficiario-descripcion'),
    '2026-01-15,-45.90,Supermercado,Compra semanal',
    tActive('lib.2026-01-16-1800-nomina-enero'),
  ].join('\n');
}

export function makeImportId(): string {
  return newId();
}
