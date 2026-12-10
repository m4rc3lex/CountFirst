#!/usr/bin/env node
// Merges translation partials into one JSON file per language.
// Each partial maps a flat key to { es, en, pt, fr } strings.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const partialsDir = join(root, 'src/i18n/partials');
const outDir = join(root, 'src/i18n/messages');
const languages = ['es', 'en', 'pt', 'fr'];

const merged = Object.fromEntries(languages.map((lang) => [lang, {}]));
const owners = new Map();
let errors = 0;

const files = readdirSync(partialsDir)
  .filter((file) => file.endsWith('.json'))
  .sort();

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(partialsDir, file), 'utf8'));
  for (const [key, value] of Object.entries(raw)) {
    if (owners.has(key)) {
      console.error(`Duplicate key "${key}" in ${file} and ${owners.get(key)}`);
      errors += 1;
      continue;
    }
    owners.set(key, file);
    for (const lang of languages) {
      const text = value?.[lang];
      if (typeof text !== 'string' || text.trim() === '') {
        console.error(`Missing ${lang} for "${key}" (${file})`);
        errors += 1;
        continue;
      }
      merged[lang][key] = text;
    }
  }
}

if (errors > 0) {
  console.error(`\n${errors} translation problem(s) found.`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
for (const lang of languages) {
  const sorted = Object.fromEntries(
    Object.keys(merged[lang])
      .sort()
      .map((key) => [key, merged[lang][key]]),
  );
  writeFileSync(join(outDir, `${lang}.json`), `${JSON.stringify(sorted, null, 2)}\n`);
}

console.log(`Merged ${files.length} partials into ${Object.keys(merged.es).length} keys × ${languages.length} languages.`);
