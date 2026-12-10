#!/usr/bin/env node
// Extracts user-visible Spanish strings from components and replaces them with t('key').
// Uses the TypeScript AST so JSX text, attributes and known object props are handled safely.
import ts from 'typescript';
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
  'label',
  'title',
  'subtitle',
  'description',
  'hint',
  'placeholder',
  'alt',
  'aria-label',
  'confirmLabel',
  'cancelLabel',
  'emptyTitle',
  'emptyDescription',
  'actionLabel',
]);

const TEXT_PROPERTIES = new Set([
  'label',
  'title',
  'subtitle',
  'description',
  'hint',
  'placeholder',
  'text',
  'message',
  'confirmLabel',
  'cancelLabel',
  'emptyTitle',
  'emptyDescription',
  'actionLabel',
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
  let base = `${namespace}.${slugify(text) || 'text'}`;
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

function findLastImport(sourceFile) {
  let last = null;
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) last = statement;
  }
  return last;
}

function transform(file) {
  const absolute = join(srcDir, file);
  if (!existsSync(absolute)) return;
  const text = readFileSync(absolute, 'utf8');
  const sourceFile = ts.createSourceFile(absolute, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const namespace = NAMESPACES[file];
  if (!namespace) return;

  const replacements = [];
  const push = (start, end, value) => replacements.push({ start, end, value });

  const numericText = (literal) => {
    const value = literal.text;
    if (!hasLetter(value) || isTechnical(value)) return null;
    return addKey(namespace, value);
  };

  function visit(node) {
    if (ts.isJsxText(node)) {
      const raw = node.getText(sourceFile);
      const trimmed = raw.trim();
      if (hasLetter(trimmed) && !isTechnical(trimmed)) {
        const key = addKey(namespace, trimmed);
        const start = node.getStart(sourceFile);
        const leading = raw.slice(0, raw.indexOf(trimmed));
        const trailing = raw.slice(raw.indexOf(trimmed) + trimmed.length);
        push(start, node.getEnd(), `${leading}{t('${key}')}${trailing}`);
      }
    } else if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.text)) {
      const init = node.initializer;
      if (init && ts.isStringLiteral(init)) {
        const key = numericText(init);
        if (key) push(init.getStart(sourceFile), init.getEnd(), `{t('${key}')}`);
      }
    } else if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(sourceFile).replace(/^['"]|['"]$/g, '');
      if (TEXT_PROPERTIES.has(name) && ts.isStringLiteral(node.initializer)) {
        const key = numericText(node.initializer);
        if (key) push(node.initializer.getStart(sourceFile), node.initializer.getEnd(), `t('${key}')`);
      }
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sourceFile);
      const isToast = callee.startsWith('toast.') && TOAST_METHODS.has(callee.split('.').pop());
      const isAlert = callee === 'alert' || callee === 'confirm';
      const isSetError = /^(set|show)?(Error|Message)$/.test(callee) || callee === 'setFormError';
      if (isToast || isAlert || isSetError) {
        for (const argument of node.arguments) {
          if (ts.isStringLiteral(argument)) {
            const key = numericText(argument);
            if (key) push(argument.getStart(sourceFile), argument.getEnd(), `t('${key}')`);
          }
        }
      }
    } else if (ts.isNewExpression(node) && node.expression.getText(sourceFile) === 'Error') {
      for (const argument of node.arguments ?? []) {
        if (ts.isStringLiteral(argument)) {
          const key = numericText(argument);
          if (key) push(argument.getStart(sourceFile), argument.getEnd(), `t('${key}')`);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  if (replacements.length === 0) return;

  const hasLocalT = /const\s*\{\s*t\b/.test(text) || /\bfunction\s+t\(/.test(text);
  let output = text;
  replacements.sort((a, b) => b.start - a.start);
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
  }

  if (!hasLocalT && !/import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*['"][^'"]*i18n/.test(output)) {
    const lastImport = findLastImport(sourceFile);
    const rel = relative(dirname(absolute), join(srcDir, 'i18n')).replace(/\\/g, '/');
    const specifier = rel.startsWith('.') ? rel : `./${rel}`;
    const insertion = `\nimport { t } from '${specifier}';`;
    if (lastImport) {
      const position = lastImport.getEnd();
      output = output.slice(0, position) + insertion + output.slice(position);
    } else {
      output = `${insertion.trim()}\n${output}`;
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
const partialPath = join(root, 'src/i18n/partials/auto-extracted.json');
if (filter) {
  console.log(report.join('\n'));
  process.exit(0);
}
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
