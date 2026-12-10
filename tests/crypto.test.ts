import { describe, expect, it } from 'vitest';
import {
  createSaltAndKey,
  decryptWithKey,
  encryptWithKey,
  encryptWithPassword,
  fromBase64,
  toBase64,
} from '../src/lib/crypto';

describe('base64 helpers', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  });
});

describe('AES-GCM encryption', () => {
  it('encrypts and decrypts a payload', async () => {
    const { key } = await createSaltAndKey('contraseña-segura');
    const payload = await encryptWithKey('{"hello":"world"}', key);
    expect(payload).not.toContain('hello');
    await expect(decryptWithKey(payload, key)).resolves.toBe('{"hello":"world"}');
  });

  it('uses a random IV so payloads differ', async () => {
    const { key } = await createSaltAndKey('contraseña-segura');
    const first = await encryptWithKey('mismo texto', key);
    const second = await encryptWithKey('mismo texto', key);
    expect(first).not.toBe(second);
  });

  it('fails with the wrong password', async () => {
    const payload = await encryptWithPassword('datos privados', 'correcta');
    await expect(
      (async () => {
        const { key } = await createSaltAndKey('incorrecta');
        return decryptWithKey(payload, key);
      })(),
    ).rejects.toThrow();
  });

  it('rejects truncated payloads', async () => {
    const { key } = await createSaltAndKey('contraseña');
    await expect(decryptWithKey(toBase64(new Uint8Array(5)), key)).rejects.toThrow();
  });

  it('produces a random salt and a usable key', async () => {
    const first = await createSaltAndKey('misma');
    const second = await createSaltAndKey('misma');
    expect(first.salt).not.toBe(second.salt);
    expect(fromBase64(first.salt)).toHaveLength(16);
    expect(first.key.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
  });
});
