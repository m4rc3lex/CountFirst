import Dexie, { type Table } from 'dexie';

export interface VaultRow {
  key: string;
  version: number;
  encrypted: boolean;
  /** Base64 PBKDF2 salt. Present only when encrypted. */
  salt?: string;
  /** JSON (plain) or base64(iv + ciphertext) when encrypted. */
  payload: string;
  updatedAt: number;
}

/**
 * Minimal structural type for a File System Access file handle. Declaring it
 * ourselves keeps the project compatible with TypeScript configurations whose
 * DOM library does not include the File System Access API yet.
 */
export interface BackupFileHandle {
  name: string;
  kind: 'file';
  queryPermission?: (descriptor?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (descriptor?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<'granted' | 'denied' | 'prompt'>;
  createWritable: (options?: { keepExistingData?: boolean }) => Promise<{
    write: (data: string | BufferSource | Blob) => Promise<void>;
    close: () => Promise<void>;
    abort?: () => Promise<void>;
  }>;
  getFile: () => Promise<File>;
}

export interface AutoBackupRow {
  key: string;
  handle: BackupFileHandle;
  name: string;
  enabledAt: string;
  lastWriteAt: string | null;
  lastError: string | null;
}

class CountFirstDB extends Dexie {
  vault!: Table<VaultRow, string>;
  autoBackup!: Table<AutoBackupRow, string>;

  constructor() {
    super('countfirst');
    this.version(1).stores({ vault: 'key' });
    this.version(2).stores({ vault: 'key', autoBackup: 'key' });
  }
}

export const db = new CountFirstDB();

export const VAULT_KEY = 'vault';
export const AUTO_BACKUP_KEY = 'auto-backup';
