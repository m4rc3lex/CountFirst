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

class CountFirstDB extends Dexie {
  vault!: Table<VaultRow, string>;

  constructor() {
    super('countfirst');
    this.version(1).stores({ vault: 'key' });
  }
}

export const db = new CountFirstDB();

export const VAULT_KEY = 'vault';
