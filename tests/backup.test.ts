import { describe, expect, it } from 'vitest';
import { buildBackupJson, parseBackupJson } from '../src/lib/backup';
import { createEmptyData, ensureDataShape } from '../src/lib/seed';

describe('backup', () => {
  it('round-trips app data', () => {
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
