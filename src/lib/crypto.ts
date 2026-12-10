import { t } from '../i18n';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const PBKDF2_ITERATIONS = 310_000;

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function deriveKeyFromSalt(password: string, saltB64: string): Promise<CryptoKey> {
  const salt = fromBase64(saltB64);
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password) as BufferSource,
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function createSaltAndKey(password: string): Promise<{ salt: string; key: CryptoKey }> {
  const salt = toBase64(randomBytes(16));
  const key = await deriveKeyFromSalt(password, salt);
  return { salt, key };
}

export async function encryptWithKey(plain: string, key: CryptoKey): Promise<string> {
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoder.encode(plain) as BufferSource,
  );
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return toBase64(combined);
}

export async function decryptWithKey(payload: string, key: CryptoKey): Promise<string> {
  const combined = fromBase64(payload);
  if (combined.length < 13) throw new Error(t('lib.datos-cifrados-invalidos'));
  const iv = combined.subarray(0, 12);
  const ciphertext = combined.subarray(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ciphertext as BufferSource);
  return decoder.decode(plain);
}

/** Utility for tests: encrypt + decrypt round trip with a fresh salt. */
export async function encryptWithPassword(plain: string, password: string): Promise<string> {
  const { key } = await createSaltAndKey(password);
  return encryptWithKey(plain, key);
}
