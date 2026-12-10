import {
  AUTO_BACKUP_KEY,
  db,
  type AutoBackupRow,
  type BackupFileHandle,
} from '../db/database';
import type { AppData } from '../types';
import { buildBackupJson, buildEncryptedBackupJson } from './backup';
import { t } from '../i18n';
import { tActive } from '../i18n';


export const AUTO_BACKUP_FILENAME = 'countfirst-backup.json';

export type AutoBackupPermission = 'granted' | 'prompt' | 'denied' | 'unknown';

export interface AutoBackupStatus {
  supported: boolean;
  row: AutoBackupRow | null;
  permission: AutoBackupPermission;
}

export interface AutoBackupWriteOptions {
  encrypted: boolean;
  key: CryptoKey | null;
  salt: string | null;
  requestPermission?: boolean;
}

interface SaveFilePickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<BackupFileHandle>;
}

export function supportsAutoBackup(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as SaveFilePickerWindow).showSaveFilePicker === 'function'
  );
}

async function checkPermission(
  handle: BackupFileHandle,
  mode: 'read' | 'readwrite',
  request: boolean,
): Promise<AutoBackupPermission> {
  if (!handle.queryPermission) return 'granted';
  const descriptor = { mode };
  let state = await handle.queryPermission(descriptor);
  if (state === 'granted' || !request || !handle.requestPermission) return state;
  state = await handle.requestPermission(descriptor);
  return state;
}

export async function getAutoBackupStatus(): Promise<AutoBackupStatus> {
  const supported = supportsAutoBackup();
  const row = (await db.autoBackup.get(AUTO_BACKUP_KEY)) ?? null;
  if (!row) return { supported, row: null, permission: 'unknown' };
  try {
    const permission = await checkPermission(row.handle, 'readwrite', false);
    return { supported, row, permission };
  } catch {
    return { supported, row, permission: 'unknown' };
  }
}

/** Opens the browser file picker and remembers the selected backup file. */
export async function chooseAutoBackupFile(): Promise<AutoBackupRow> {
  const picker = (window as SaveFilePickerWindow).showSaveFilePicker;
  if (!picker) {
    throw new Error(t('store.unsupportedBrowser'));
  }
  const handle = await picker({
    suggestedName: AUTO_BACKUP_FILENAME,
    types: [
      {
        description: t('lib.copia-de-seguridad-de-countfirst'),
        accept: { 'application/json': ['.json'] },
      },
    ],
  });
  const row: AutoBackupRow = {
    key: AUTO_BACKUP_KEY,
    handle,
    name: handle.name,
    enabledAt: new Date().toISOString(),
    lastWriteAt: null,
    lastError: null,
  };
  await db.autoBackup.put(row);
  return row;
}

export async function requestAutoBackupPermission(): Promise<boolean> {
  const row = await db.autoBackup.get(AUTO_BACKUP_KEY);
  if (!row) return false;
  try {
    return (await checkPermission(row.handle, 'readwrite', true)) === 'granted';
  } catch {
    return false;
  }
}

async function writeText(handle: BackupFileHandle, text: string): Promise<void> {
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (err) {
    try {
      await writable.abort?.();
    } catch {
      // Ignore abort errors; the original failure is more useful.
    }
    throw err;
  }
}

/**
 * Writes a backup to the configured file. Returns false when no file is
 * configured or the browser has not granted write permission.
 */
export async function writeAutoBackup(
  data: AppData,
  options: AutoBackupWriteOptions,
): Promise<boolean> {
  const row = await db.autoBackup.get(AUTO_BACKUP_KEY);
  if (!row) return false;

  let permission: AutoBackupPermission;
  try {
    permission = await checkPermission(
      row.handle,
      'readwrite',
      options.requestPermission ?? false,
    );
  } catch {
    permission = 'denied';
  }
  if (permission !== 'granted') {
    await db.autoBackup.update(AUTO_BACKUP_KEY, {
      lastError: tActive('lib.el-navegador-necesita-permiso-para-escribir-en-e'),
    });
    return false;
  }

  try {
    let text: string;
    if (options.encrypted) {
      if (!options.key || !options.salt) {
        throw new Error(t('lib.no-hay-una-clave-de-cifrado-disponible'));
      }
      text = await buildEncryptedBackupJson(data, options.salt, options.key);
    } else {
      text = buildBackupJson(data);
    }
    await writeText(row.handle, text);
    await db.autoBackup.update(AUTO_BACKUP_KEY, {
      lastWriteAt: new Date().toISOString(),
      lastError: null,
    });
    return true;
  } catch (err) {
    await db.autoBackup.update(AUTO_BACKUP_KEY, {
      lastError:
        err instanceof Error ? err.message : tActive('lib.no-se-pudo-escribir-la-copia-automatica'),
    });
    throw err;
  }
}

/** Reads the configured file, if it is still accessible. */
export async function readAutoBackupFile(): Promise<{ text: string; name: string } | null> {
  try {
    const row = await db.autoBackup.get(AUTO_BACKUP_KEY);
    if (!row) return null;
    const permission = await checkPermission(row.handle, 'read', false);
    if (permission !== 'granted') return null;
    const file = await row.handle.getFile();
    return { text: await file.text(), name: row.name };
  } catch {
    return null;
  }
}

export async function disableAutoBackup(): Promise<void> {
  cancelScheduledAutoBackup();
  await db.autoBackup.delete(AUTO_BACKUP_KEY);
}

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: { data: AppData; options: AutoBackupWriteOptions } | null = null;

/** Debounced write used after every persisted change. */
export function scheduleAutoBackup(data: AppData, options: AutoBackupWriteOptions): void {
  pending = { data, options };
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void flushAutoBackup();
  }, 1800);
}

export function cancelScheduledAutoBackup(): void {
  pending = null;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

/** Flushes any pending debounced backup (e.g. when the tab is hidden). */
export async function flushAutoBackup(): Promise<void> {
  if (!pending) return;
  const job = pending;
  pending = null;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  try {
    await writeAutoBackup(job.data, job.options);
  } catch (err) {
    console.error(tActive('lib.no-se-pudo-actualizar-la-copia-automatica'), err);
  }
}
