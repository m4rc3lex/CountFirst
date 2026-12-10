#!/usr/bin/env node
// Rebuilds translations for keys that were extracted while the partial file was not
// being written (filtered runs). It reads the original file from git and maps each
// user-visible string to its generated key.
import { parse } from '@babel/parser';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [file, rev, partial] = process.argv.slice(2);
const text = execFileSync('git', ['show', `${rev}:${file}`], { encoding: 'utf8' });
const es = JSON.parse(readFileSync('src/i18n/messages/es.json', 'utf8'));
const missing = new Set(
  JSON.parse(execFileSync('node', ['-e', `
    const {readdirSync,readFileSync,statSync}=require('fs');const {join}=require('path');
    const es=require('./src/i18n/messages/es.json');
    function walk(d){return readdirSync(d).flatMap(e=>{const f=join(d,e);if(statSync(f).isDirectory())return f.includes('i18n/messages')?[]:walk(f);return /\\.(ts|tsx)$/.test(e)?[f]:[]})}
    const out=new Set();
    for(const f of walk('src')){const s=readFileSync(f,'utf8');for(const m of s.matchAll(/\\b(?:t|tActive|translate)\\(\\s*['"]([^'"]+)['"]/g)){if(!(m[1] in es))out.add(m[1])}}
    console.log(JSON.stringify([...out]));
  `], { encoding: 'utf8' })),
);

const slugify = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');

const hasLetter = (value) => /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(value);
const isTechnical = (value) =>
  !value ||
  value.length < 2 ||
  /^[\s\d.,:%+*/#()-]+$/.test(value) ||
  /^(https?:|\/|#|\.\/|\.\.\/)/.test(value) ||
  /^[a-z0-9-]+$/.test(value);

const ast = parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
const found = {};

function register(value) {
  if (!hasLetter(value) || isTechnical(value)) return;
  const key = `dash.${slugify(value)}`;
  if (missing.has(key)) found[key] = value;
}

function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(walk);
  if (node.type === 'JSXText') register(node.value.trim());
  if (node.type === 'JSXAttribute' && ['label', 'title', 'subtitle', 'description', 'hint', 'placeholder', 'alt', 'aria-label', 'confirmLabel', 'cancelLabel', 'emptyTitle', 'emptyDescription', 'actionLabel'].includes(node.name?.name)) {
    if (node.value?.type === 'StringLiteral') register(node.value.value);
  }
  if (node.type === 'ObjectProperty' && ['label', 'title', 'subtitle', 'description', 'hint', 'placeholder', 'text', 'message'].includes(node.key?.name ?? node.key?.value)) {
    if (node.value?.type === 'StringLiteral') register(node.value.value);
  }
  if (node.type === 'CallExpression' && node.callee?.type === 'MemberExpression' && node.callee.object?.name === 'toast') {
    for (const argument of node.arguments) if (argument.type === 'StringLiteral') register(argument.value);
  }
  if (node.type === 'CallExpression' && node.callee?.type === 'Identifier' && /^(set|show)?(Error|Message)$/.test(node.callee.name)) {
    for (const argument of node.arguments) if (argument.type === 'StringLiteral') register(argument.value);
  }
  if (node.type === 'ReturnStatement' && node.argument?.type === 'StringLiteral') register(node.argument.value);
  for (const key of Object.keys(node)) {
    if (['loc', 'start', 'end', 'leadingComments', 'trailingComments'].includes(key)) continue;
    const value = node[key];
    if (value && typeof value === 'object') walk(value);
  }
}

walk(ast.program);

const stillMissing = [...missing].filter((key) => !(key in found));
console.log(`Recuperadas ${Object.keys(found).length}/${missing.size}`);
if (stillMissing.length) console.log(`Sin recuperar:\n${stillMissing.join('\n')}`);

const existing = JSON.parse(readFileSync(partial, 'utf8'));
for (const [key, value] of Object.entries(found)) {
  existing[key] = { es: value, en: '', pt: '', fr: '' };
}
writeFileSync(partial, `${JSON.stringify(existing, null, 2)}\n`);
