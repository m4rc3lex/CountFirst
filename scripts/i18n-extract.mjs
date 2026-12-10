#!/usr/bin/env node
// Extracts user-visible Spanish strings from components and replaces them with t('key').
// Uses @babel/parser (TypeScript + JSX) so JSX text, attributes and known props are safe.
import { parse } from '@babel/parser';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const srcDir = join(root, 'src');

const NAMESPACES = {
  'App.tsx': 'app',
  'components/layout/AppShell.tsx': 'shell',
  'components/LockScreen.tsx': 'lock',
  'components/Onboarding.tsx': 'onboarding',
  'components/RestoreBackupDialog.tsx': 'restore',
  'components/ui/index.tsx': 'ui',
  'pages/DashboardPage.tsx': 'dash',
  'pages/TransactionsPage.tsx': 'tx',
  'pages/AccountsPage.tsx': 'accounts',
  'pages/BudgetsPage.tsx': 'budgets',
  'pages/RecurringPage.tsx': 'recurringPage',
  'pages/GoalsPage.tsx': 'goals',
  'pages/DebtsPage.tsx': 'debts',
  'pages/ReportsPage.tsx': 'reports',
  'pages/SettingsPage.tsx': 'settingsPage',
  'features/settings/DataSettings.tsx': 'data',
  'features/settings/SecuritySettings.tsx': 'security',
  'features/settings/CategoriesSettings.tsx': 'categories',
  'features/settings/TagsSettings.tsx': 'tags',
  'features/settings/RatesSettings.tsx': 'rates',
  'features/settings/GeneralSettings.tsx': null,
  'features/transactions/TransactionForm.tsx': 'txform',
  'features/transactions/TransferForm.tsx': 'transfer',
  'features/import/ImportWizard.tsx': 'import',
  'lib/backup.ts': 'lib',
  'lib/autoBackup.ts': 'lib',
  'lib/csv.ts': 'lib',
  'lib/crypto.ts': 'lib',
  'lib/finance.ts': 'lib',
  'lib/theme.ts': 'lib',
};

const TEXT_ATTRIBUTES = new Set([
  'label', 'title', 'subtitle', 'description', 'hint', 'placeholder', 'alt',
  'aria-label', 'confirmLabel', 'cancelLabel', 'emptyTitle', 'emptyDescription', 'actionLabel',
]);

const TEXT_PROPERTIES = new Set([
  'label', 'title', 'subtitle', 'description', 'hint', 'placeholder', 'text',
  'message', 'confirmLabel', 'cancelLabel', 'emptyTitle', 'emptyDescription', 'actionLabel',
]);

const TOAST_METHODS = new Set(['success', 'error', 'info', 'warning']);

const hasLetter = (value) => /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(value);
const isTechnical = (value) =>
  !value ||
  value.length < 2 ||
  /^[\s\d.,:%+*/#()-]+$/.test(value) ||
  /^(https?:|\/|#|\.\/|\.\.\/)/.test(value) ||
  /^[a-z0-9-]+$/.test(value);

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
}

const es = JSON.parse(readFileSync(join(root, 'src/i18n/messages/es.json'), 'utf8'));
const knownByText = new Map();
for (const [key, value] of Object.entries(es)) {
  if (!knownByText.has(value)) knownByText.set(value, key);
}

const inventory = {};
const used = new Set();
const report = [];

function addKey(namespace, text) {
  if (knownByText.has(text)) return knownByText.get(text);
  const base = `${namespace}.${slugify(text) || 'text'}`;
  let key = base;
  let counter = 2;
  while (used.has(key) && inventory[key]?.es !== text) {
    key = `${base}-${counter}`;
    counter += 1;
  }
  used.add(key);
  if (!inventory[key]) inventory[key] = { es: text };
  knownByText.set(text, key);
  return key;
}

const isString = (node) => node && (node.type === 'StringLiteral' || node.type === 'Literal');
const isTemplate = (node) => node && node.type === 'TemplateLiteral';

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (typeof node.type === 'string') visit(node);
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'leadingComments' || key === 'trailingComments') continue;
    const value = node[key];
    if (value && typeof value === 'object') walk(value, visit);
  }
}

function transform(file) {
  const absolute = join(srcDir, file);
  if (!existsSync(absolute)) return;
  const text = readFileSync(absolute, 'utf8');
  const namespace = NAMESPACES[file];
  if (!namespace) return;

  let ast;
  try {
    ast = parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'], errorRecovery: true });
  } catch (error) {
    console.error(`No se pudo analizar ${file}: ${error.message}`);
    return;
  }

  const replacements = [];
  const push = (start, end, value) => replacements.push({ start, end, value });
  const keyFor = (value) => (hasLetter(value) && !isTechnical(value) ? addKey(namespace, value) : null);

  walk(ast.program, (node) => {
    if (node.type === 'JSXText') {
      const raw = node.value;
      const trimmed = raw.trim();
      if (hasLetter(trimmed) && !isTechnical(trimmed)) {
        const key = addKey(namespace, trimmed);
        const leading = raw.slice(0, raw.indexOf(trimmed));
        const trailing = raw.slice(raw.indexOf(trimmed) + trimmed.length);
        push(node.start, node.end, `${leading}{t('${key}')}${trailing}`);
      }
      return;
    }

    if (node.type === 'JSXAttribute' && node.name && TEXT_ATTRIBUTES.has(node.name.name)) {
      if (isString(node.value)) {
        const key = keyFor(node.value.value);
        if (key) push(node.value.start, node.value.end, `{t('${key}')}`);
      }
      return;
    }

    if (node.type === 'ObjectProperty' || node.type === 'ObjectMethod') {
      const name = node.key?.name ?? node.key?.value;
      if (TEXT_PROPERTIES.has(name) && isString(node.value)) {
        const key = keyFor(node.value.value);
        if (key) push(node.value.start, node.value.end, `t('${key}')`);
      }
      return;
    }

    if (node.type === 'CallExpression') {
      const callee = node.callee;
      const isToast =
        callee?.type === 'MemberExpression' &&
        callee.object?.type === 'Identifier' &&
        callee.object.name === 'toast' &&
        TOAST_METHODS.has(callee.property?.name);
      const isAlert =
        callee?.type === 'Identifier' && (callee.name === 'alert' || callee.name === 'confirm');
      const isSetError =
        callee?.type === 'Identifier' && /^(set|show)?(Error|Message)$/.test(callee.name);
      if (isToast || isAlert || isSetError) {
        for (const argument of node.arguments) {
          if (isString(argument)) {
            const key = keyFor(argument.value);
            if (key) push(argument.start, argument.end, `t('${key}')`);
          }
        }
      }
      return;
    }

    if (node.type === 'ReturnStatement' && node.argument && isString(node.argument)) {
      const key = keyFor(node.argument.value);
      if (key) push(node.argument.start, node.argument.end, `t('${key}')`);
      return;
    }

    if (node.type === 'NewExpression' && node.callee?.name === 'Error') {
      for (const argument of node.arguments) {
        if (isString(argument)) {
          const key = keyFor(argument.value);
          if (key) push(argument.start, argument.end, `t('${key}')`);
        }
      }
    }
  });

  if (replacements.length === 0) return;

  const hasLocalT = /const\s*\{\s*t\b/.test(text) || /\bfunction\s+t\(/.test(text);
  let output = text;
  replacements.sort((a, b) => b.start - a.start);
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
  }

  if (!hasLocalT && !/import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*['"][^'"]*i18n/.test(output)) {
    const rel = relative(dirname(absolute), join(srcDir, 'i18n')).replace(/\\/g, '/');
    const specifier = rel.startsWith('.') ? rel : `./${rel}`;
    const insertion = `import { t } from '${specifier}';\n`;
    const imports = ast.program.body.filter((statement) => statement.type === 'ImportDeclaration');
    if (imports.length > 0) {
      const position = imports[imports.length - 1].end;
      output = `${output.slice(0, position)}\n${insertion}${output.slice(position)}`;
    } else {
      output = insertion + output;
    }
  }

  writeFileSync(absolute, output);
  report.push(`${file}: ${replacements.length} textos`);
}

const filter = process.argv[2];
for (const file of Object.keys(NAMESPACES)) {
  if (!filter || file.includes(filter)) transform(file);
}

mkdirSync(join(root, 'src/i18n/partials'), { recursive: true });
if (filter) {
  console.log(report.join('\n'));
  process.exit(0);
}

const partialPath = join(root, 'src/i18n/partials/auto-extracted.json');
writeFileSync(
  partialPath,
  `${JSON.stringify(
    Object.fromEntries(
      Object.keys(inventory)
        .sort()
        .map((key) => [key, { es: inventory[key].es, en: '', pt: '', fr: '' }]),
    ),
    null,
    2,
  )}\n`,
);

console.log(report.join('\n'));
console.log(`\n${Object.keys(inventory).length} new strings → ${relative(root, partialPath)}`);
