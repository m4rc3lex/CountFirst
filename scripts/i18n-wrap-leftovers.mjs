#!/usr/bin/env node
// Second extraction pass for literals the first pass skipped (mostly ternary
// expressions inside JSX). Wraps an explicit allowlist of strings in t()/tActive().
import { parse } from '@babel/parser';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const es = JSON.parse(readFileSync('src/i18n/messages/es.json', 'utf8'));
const partialPath = 'src/i18n/partials/auto-extracted.json';
const partial = JSON.parse(readFileSync(partialPath, 'utf8'));

const NAMESPACES = {
  'src/App.tsx': 'app',
  'src/components/LockScreen.tsx': 'lock',
  'src/components/RestoreBackupDialog.tsx': 'restore',
  'src/components/ui/index.tsx': 'ui',
  'src/features/import/ImportWizard.tsx': 'import',
  'src/features/settings/CategoriesSettings.tsx': 'categories',
  'src/features/settings/DataSettings.tsx': 'data',
  'src/features/settings/RatesSettings.tsx': 'rates',
  'src/features/settings/SecuritySettings.tsx': 'security',
  'src/features/settings/TagsSettings.tsx': 'tags',
  'src/features/transactions/TransactionForm.tsx': 'txform',
  'src/features/transactions/TransferForm.tsx': 'transfer',
  'src/pages/AccountsPage.tsx': 'accounts',
  'src/pages/BudgetsPage.tsx': 'budgets',
  'src/pages/DashboardPage.tsx': 'dash',
  'src/pages/DebtsPage.tsx': 'debts',
  'src/pages/GoalsPage.tsx': 'goals',
  'src/pages/RecurringPage.tsx': 'recurringPage',
  'src/pages/ReportsPage.tsx': 'reports',
  'src/pages/TransactionsPage.tsx': 'tx',
  'src/lib/autoBackup.ts': 'lib',
  'src/lib/csv.ts': 'lib',
  'src/lib/finance.ts': 'lib',
  'src/store/useAppStore.ts': 'store',
};

const SKIP = [
  /^[a-z]{2}-[A-Z]{2}$/,
  /^[a-z][\w]*(\.[\w]+)+$/,
  /^(EEEE|d |MMMM|yyyy|h:mm)/,
  /^https?:/,
];

const allow = new Set();
for (const line of readFileSync('/tmp/leftovers.txt', 'utf8').split('\n')) {
  const match = line.match(/^(src\/[^:]+):(\d+)\s+"(.*)"$/);
  if (!match) continue;
  const [, file, number, encoded] = match;
  if (!NAMESPACES[file]) continue;
  const value = JSON.parse(`"${encoded}"`);
  if (SKIP.some((pattern) => pattern.test(value))) continue;
  allow.add(`${file}:${number}:${value}`);
}

const slugify = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');

const used = new Set([...Object.keys(es), ...Object.keys(partial)]);
const created = {};

function keyFor(namespace, text) {
  const existing = Object.entries({ ...es, ...partial }).find(([, value]) => value === text || value?.es === text);
  if (existing) return existing[0];
  const base = `${namespace}.${slugify(text) || 'text'}`;
  let key = base;
  let counter = 2;
  while (used.has(key) && partial[key]?.es !== text) {
    key = `${base}-${counter}`;
    counter += 1;
  }
  used.add(key);
  partial[key] = { es: text, en: '', pt: '', fr: '' };
  created[key] = text;
  return key;
}

let files = 0;
let replaced = 0;
for (const file of Object.keys(NAMESPACES)) {
  if (!existsSync(file)) continue;
  const source = readFileSync(file, 'utf8');
  const ast = parse(source, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const namespace = NAMESPACES[file];
  const useActive = file.endsWith('.ts');
  const fn = useActive ? 'tActive' : 't';
  const replacements = [];

  (function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (node.type === 'StringLiteral') {
      const key = `${file}:${node.loc.start.line}:${node.value}`;
      if (allow.has(key)) {
        const generated = keyFor(namespace, node.value);
        replacements.push({
          start: node.start,
          end: node.end,
          value: `${fn}('${generated}')`,
        });
      }
    }
    for (const key of Object.keys(node)) {
      if (['loc', 'start', 'end'].includes(key)) continue;
      const value = node[key];
      if (value && typeof value === 'object') visit(value);
    }
  })(ast.program);

  if (!replacements.length) continue;

  let output = source;
  replacements.sort((a, b) => b.start - a.start);
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
    replaced += 1;
  }

  const alreadyImported = new RegExp(`import\\s*\\{[^}]*\\b${fn}\\b[^}]*\\}\\s*from\\s*['"][^'"]*i18n`).test(output);
  if (!alreadyImported) {
    const i18nPath = relativeSpecifier(dirname(file), join(root, 'src/i18n'));
    const imports = ast.program.body.filter((statement) => statement.type === 'ImportDeclaration');
    const insertion = `\nimport { ${fn} } from '${i18nPath}';`;
    if (imports.length) {
      const position = imports[imports.length - 1].end;
      output = output.slice(0, position) + insertion + output.slice(position);
    } else {
      output = insertion.trim() + '\n' + output;
    }
  }

  writeFileSync(file, output);
  files += 1;
}

function relativeSpecifier(from, to) {
  const relative = join(from, to).replace(/\\/g, '/');
  return relative.startsWith('.') ? relative : `./${relative}`;
}

writeFileSync(partialPath, `${JSON.stringify(partial, null, 2)}\n`);
console.log(`${replaced} literales en ${files} archivos; ${Object.keys(created).length} claves nuevas.`);
if (Object.keys(created).length) console.log(Object.keys(created).join('\n'));
