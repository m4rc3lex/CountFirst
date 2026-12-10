import { describe, expect, it } from 'vitest';
import {
  buildBackupJson,
  buildEncryptedBackupJson,
  decryptBackupJson,
  inspectBackupJson,
  parseBackupJson,
} from '../src/lib/backup';
import { createSaltAndKey } from '../src/lib/crypto';
import { createEmptyData, ensureDataShape } from '../src/lib/seed';

function sampleData() {
  const data = createEmptyData({ baseCurrency: 'USD', onboarded: true });
  data.accounts.push({
    id: 'a1',
    name: 'Cuenta',
    type: 'bank',
    currency: 'USD',
    initialBalance: 500,
    color: '#6366f1',
    icon: 'landmark',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  return data;
}

describe('backup', () => {
  it('round-trips app data', () => {
    const data = sampleData();
    const json = buildBackupJson(data);
    const restored = parseBackupJson(json);
    expect(restored.settings.baseCurrency).toBe('USD');
    expect(restored.accounts).toHaveLength(1);
    expect(restored.accounts[0].name).toBe('Cuenta');
    expect(restored.categories.length).toBeGreaterThan(0);
  });

  it('rejects invalid JSON and foreign files', () => {
    expect(() => parseBackupJson('{')).toThrow('JSON');
    expect(() => parseBackupJson('"hola"')).toThrow('CountFirst');
    expect(() => parseBackupJson('{"foo":1}')).toThrow('CountFirst');
  });

  it('encrypts and decrypts backups', async () => {
    const data = sampleData();
    const { salt, key } = await createSaltAndKey('contraseña-maestra');
    const json = await buildEncryptedBackupJson(data, salt, key);
    expect(json).not.toContain('"Cuenta"');
    expect(inspectBackupJson(json)).toMatchObject({ kind: 'encrypted', salt });

    await expect(decryptBackupJson(json, 'incorrecta')).rejects.toThrow('Contraseña');
    const restored = await decryptBackupJson(json, 'contraseña-maestra');
    expect(restored.data.accounts[0].name).toBe('Cuenta');
    expect(restored.encryption?.salt).toBe(salt);
  });

  it('does not parse encrypted backups as plain JSON', async () => {
    const { salt, key } = await createSaltAndKey('clave');
    const json = await buildEncryptedBackupJson(sampleData(), salt, key);
    expect(() => parseBackupJson(json)).toThrow('cifrada');
  });
});

describe('ensureDataShape', () => {
  it('fills missing collections and settings', () => {
    const data = ensureDataShape({ settings: { baseCurrency: 'GBP' } as never });
    expect(data.settings.baseCurrency).toBe('GBP');
    expect(data.settings.theme).toBe('system');
    expect(data.accounts).toEqual([]);
    expect(Array.isArray(data.categories)).toBe(true);
    expect(Array.isArray(data.goalContributions)).toBe(true);
  });

  it('returns an empty dataset for invalid input', () => {
    const data = ensureDataShape(null);
    expect(data.accounts).toEqual([]);
    expect(data.settings.onboarded).toBe(false);
  });
});
