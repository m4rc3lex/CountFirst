import type { AppData } from '../types';
import { ensureDataShape } from './seed';
import { downloadFile } from './csv';
import { decryptWithKey, deriveKeyFromSalt, encryptWithKey } from './crypto';
import { t } from '../i18n';


export const BACKUP_APP = 'countfirst';

export interface EncryptedBackupPayload {
  kind: 'encrypted';
  salt: string;
  payload: string;
  version: number;
  exportedAt: string | null;
}

export type BackupPayload = { kind: 'plain'; data: AppData } | EncryptedBackupPayload;

export interface DecryptedBackup {
  data: AppData;
  /** Present when the backup itself was encrypted. */
  encryption: { key: CryptoKey; salt: string } | null;
}

function parseObject(text: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(t('lib.el-archivo-no-es-un-json-valido'));
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(t('lib.el-archivo-no-contiene-datos-de-countfirst'));
  }
  return parsed as Record<string, unknown>;
}

function isEncryptedEnvelope(obj: Record<string, unknown>): boolean {
  return obj.encrypted === true && typeof obj.salt === 'string' && typeof obj.payload === 'string';
}

function validateData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') {
    throw new Error(t('lib.el-archivo-no-contiene-datos-de-countfirst'));
  }
  const candidate = raw as Partial<AppData>;
  if (!Array.isArray(candidate.accounts)) {
    throw new Error(t('lib.el-archivo-no-parece-una-copia-de-seguridad-de-c'));
  }
  const data = ensureDataShape(candidate);
  if (
    data.accounts.length === 0 &&
    data.transactions.length === 0 &&
    data.categories.length === 0
  ) {
    throw new Error(t('lib.la-copia-de-seguridad-esta-vacia-o-danada'));
  }
  return data;
}

function parsePlainObject(obj: Record<string, unknown>): AppData {
  return validateData(obj.data ?? obj);
}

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

export async function buildEncryptedBackupJson(
  data: AppData,
  salt: string,
  key: CryptoKey,
): Promise<string> {
  const payload = await encryptWithKey(JSON.stringify(data), key);
  return JSON.stringify(
    {
      app: BACKUP_APP,
      kind: 'backup',
      version: data.version,
      exportedAt: new Date().toISOString(),
      encrypted: true,
      salt,
      payload,
    },
    null,
    2,
  );
}

export function downloadBackup(data: AppData): void {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadFile(`countfirst-backup-${stamp}.json`, buildBackupJson(data), 'application/json');
}

/** Detects whether a backup is plain JSON or an encrypted envelope. */
export function inspectBackupJson(text: string): BackupPayload {
  const obj = parseObject(text);
  if (isEncryptedEnvelope(obj)) {
    return {
      kind: 'encrypted',
      salt: obj.salt as string,
      payload: obj.payload as string,
      version: typeof obj.version === 'number' ? obj.version : 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null,
    };
  }
  return { kind: 'plain', data: parsePlainObject(obj) };
}

/** Parses an unencrypted backup. Kept for compatibility with the manual export. */
export function parseBackupJson(text: string): AppData {
  const payload = inspectBackupJson(text);
  if (payload.kind === 'encrypted') {
    throw new Error(t('lib.la-copia-esta-cifrada-introduce-la-contrasena-ma'));
  }
  return payload.data;
}

/** Decrypts an encrypted backup, or returns the data of a plain one. */
export async function decryptBackupJson(
  text: string,
  password: string,
): Promise<DecryptedBackup> {
  const payload = inspectBackupJson(text);
  if (payload.kind === 'plain') {
    return { data: payload.data, encryption: null };
  }
  const key = await deriveKeyFromSalt(password, payload.salt);
  let plain: string;
  try {
    plain = await decryptWithKey(payload.payload, key);
  } catch {
    throw new Error(t('lib.contrasena-incorrecta-o-copia-de-seguridad-danad'));
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(plain);
  } catch {
    throw new Error(t('lib.la-copia-de-seguridad-esta-danada'));
  }
  return { data: validateData(parsed), encryption: { key, salt: payload.salt } };
}
