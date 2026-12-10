import type { AppData } from '../types';
import { ensureDataShape } from './seed';
import { downloadFile } from './csv';

export const BACKUP_APP = 'countfirst';

export function buildBackupJson(data: AppData): string {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      kind: 'backup',
      version: data.version,
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2,
  );
}

export function downloadBackup(data: AppData): void {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadFile(`countfirst-backup-${stamp}.json`, buildBackupJson(data), 'application/json');
}

export function parseBackupJson(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El archivo no contiene datos de CountFirst.');
  }
  const obj = parsed as Record<string, unknown>;
  const raw = (obj.data ?? obj) as Partial<AppData>;
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as AppData).accounts)) {
    throw new Error('El archivo no parece una copia de seguridad de CountFirst.');
  }
  const data = ensureDataShape(raw);
  if (data.accounts.length === 0 && data.transactions.length === 0 && data.categories.length === 0) {
    throw new Error('La copia de seguridad está vacía o dañada.');
  }
  return data;
}
