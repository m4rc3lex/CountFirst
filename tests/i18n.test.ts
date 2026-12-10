import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/messages/en.json';
import es from '../src/i18n/messages/es.json';
import fr from '../src/i18n/messages/fr.json';
import pt from '../src/i18n/messages/pt.json';

const dictionaries = { es, en, pt, fr };
type Dict = Record<string, string>;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (full.includes(`${join('src', 'i18n', 'messages')}`)) return [];
      return walk(full);
    }
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const pattern = /\b(?:t|tActive|translate)\(\s*['"]([^'"]+)['"]/g;
  for (const file of walk(join(process.cwd(), 'src'))) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(pattern)) {
      keys.set(match[1], relative(process.cwd(), file));
    }
  }
  return keys;
}

describe('translations', () => {
  it('has the same keys in every language', () => {
    const base = Object.keys(es).sort();
    for (const [language, dictionary] of Object.entries(dictionaries)) {
      expect(Object.keys(dictionary).sort(), `${language} keys`).toEqual(base);
    }
  });

  it('has no empty translations', () => {
    for (const [language, dictionary] of Object.entries(dictionaries)) {
      for (const [key, value] of Object.entries(dictionary as Dict)) {
        expect(value.trim(), `${language}:${key}`).not.toBe('');
      }
    }
  });

  it('uses the same placeholders in every language', () => {
    const placeholders = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const key of Object.keys(es)) {
      const expected = placeholders((es as Dict)[key]);
      for (const [language, dictionary] of Object.entries(dictionaries)) {
        expect(placeholders((dictionary as Dict)[key]), `${language}:${key}`).toEqual(expected);
      }
    }
  });

  it('has a translation for every key used in the source', () => {
    const missing: string[] = [];
    for (const [key, file] of usedKeys()) {
      if (!(key in es)) missing.push(`${key} (${file})`);
    }
    expect(missing, 'claves usadas sin traducir').toEqual([]);
  });
});
