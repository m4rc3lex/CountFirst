import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, type AutoBackupRow, type BackupFileHandle } from '../src/db/database';
import {
  chooseAutoBackupFile,
  disableAutoBackup,
  flushAutoBackup,
  getAutoBackupStatus,
  readAutoBackupFile,
  scheduleAutoBackup,
  supportsAutoBackup,
  writeAutoBackup,
} from '../src/lib/autoBackup';
import {
  decryptBackupJson,
  inspectBackupJson,
  parseBackupJson,
} from '../src/lib/backup';
import { createSaltAndKey } from '../src/lib/crypto';
import { createEmptyData } from '../src/lib/seed';

function makeData(name = 'Cuenta CUP') {
  const data = createEmptyData({
    baseCurrency: 'CUP',
    onboarded: true,
  });
  data.accounts.push({
    id: 'a1',
    name,
    type: 'bank',
    currency: 'CUP',
    initialBalance: 1000,
    color: '#6366f1',
    icon: 'landmark',
    archived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  });
  return data;
}

function makeHandle(name = 'countfirst-backup.json') {
  let content = '';
  const handle: BackupFileHandle = {
    name,
    kind: 'file',
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => {
      content = '';
      return {
        write: async (data) => {
          content += typeof data === 'string' ? data : '';
        },
        close: async () => undefined,
        abort: async () => undefined,
      };
    },
    getFile: async () => new File([content], name, { type: 'application/json' }),
  };
  return { handle, content: () => content };
}

function installWindow(handle: BackupFileHandle) {
  (globalThis as unknown as { window: unknown }).window = {
    showSaveFilePicker: async () => handle,
  };
}

interface AutoBackupTableMock {
  get: (key: string) => Promise<AutoBackupRow | undefined>;
  put: (row: AutoBackupRow) => Promise<string>;
  update: (key: string, changes: Partial<AutoBackupRow>) => Promise<number>;
  delete: (key: string) => Promise<void>;
  count: () => Promise<number>;
}

let rows: Map<string, AutoBackupRow>;

beforeEach(() => {
  rows = new Map();
  const table = db.autoBackup as unknown as AutoBackupTableMock;
  vi.spyOn(table, 'get').mockImplementation(async (key) => rows.get(String(key)));
  vi.spyOn(table, 'put').mockImplementation(async (row) => {
    rows.set(row.key, row);
    return row.key;
  });
  vi.spyOn(table, 'update').mockImplementation(async (key, changes) => {
    const current = rows.get(String(key));
    if (current) {
      rows.set(String(key), { ...current, ...changes });
    }
    return 1;
  });
  vi.spyOn(table, 'delete').mockImplementation(async (key) => {
    rows.delete(String(key));
  });
  vi.spyOn(table, 'count').mockImplementation(async () => rows.size);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('automatic file backups', () => {
  it('detects support and writes plain JSON to the chosen file', async () => {
    const { handle, content } = makeHandle();
    installWindow(handle);
    expect(supportsAutoBackup()).toBe(true);

    const row = await chooseAutoBackupFile();
    expect(row.name).toBe('countfirst-backup.json');

    const data = makeData();
    await expect(
      writeAutoBackup(data, { encrypted: false, key: null, salt: null }),
    ).resolves.toBe(true);

    const read = await readAutoBackupFile();
    expect(read?.text).toBe(content());
    expect(parseBackupJson(read!.text).accounts[0].name).toBe('Cuenta CUP');

    const status = await getAutoBackupStatus();
    expect(status.row?.name).toBe('countfirst-backup.json');
    expect(status.permission).toBe('granted');
    expect(status.row?.lastWriteAt).not.toBeNull();
  });

  it('writes encrypted backups when encryption is enabled', async () => {
    const { handle } = makeHandle();
    installWindow(handle);
    await chooseAutoBackupFile();

    const { salt, key } = await createSaltAndKey('clave-segura');
    await writeAutoBackup(makeData('Cuenta cifrada'), { encrypted: true, key, salt });

    const read = await readAutoBackupFile();
    const inspected = inspectBackupJson(read!.text);
    expect(inspected.kind).toBe('encrypted');
    expect(read!.text).not.toContain('"Cuenta cifrada"');

    const decrypted = await decryptBackupJson(read!.text, 'clave-segura');
    expect(decrypted.data.accounts[0].name).toBe('Cuenta cifrada');
    await expect(decryptBackupJson(read!.text, 'incorrecta')).rejects.toThrow('Contraseña');
  });

  it('flushes debounced writes and can be disabled', async () => {
    const { handle, content } = makeHandle();
    installWindow(handle);
    await chooseAutoBackupFile();

    scheduleAutoBackup(makeData('Guardado diferido'), {
      encrypted: false,
      key: null,
      salt: null,
    });
    await flushAutoBackup();
    expect(content()).toContain('Guardado diferido');

    await disableAutoBackup();
    expect(await db.autoBackup.count()).toBe(0);
    expect(await readAutoBackupFile()).toBeNull();
  });

  it('reports a missing permission instead of writing', async () => {
    const { handle, content } = makeHandle();
    handle.queryPermission = async () => 'prompt';
    handle.requestPermission = async () => 'prompt';
    installWindow(handle);
    await chooseAutoBackupFile();

    await expect(
      writeAutoBackup(makeData(), { encrypted: false, key: null, salt: null }),
    ).resolves.toBe(false);
    expect(content()).toBe('');
    const status = await getAutoBackupStatus();
    expect(status.permission).toBe('prompt');
    expect(status.row?.lastError).toContain('permiso');
  });
});
