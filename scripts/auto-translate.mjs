#!/usr/bin/env node
// Fills en/pt/fr for src/i18n/partials/auto-extracted.json using a batch translator.
// Run once after the extraction codemod; results are committed like any other translation.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const partialPath = join(root, 'src/i18n/partials/auto-extracted.json');
const data = JSON.parse(readFileSync(partialPath, 'utf8'));

const OVERRIDES = {
  en: {
    'Guardar': 'Save',
    'Cancelar': 'Cancel',
    'Eliminar': 'Delete',
    'Cerrar': 'Close',
    'Buscar': 'Search',
    'Añadir': 'Add',
    'Nuevo': 'New',
    'Editar': 'Edit',
    'Atrás': 'Back',
    'Siguiente': 'Next',
    'Continuar': 'Continue',
    'Hecho': 'Done',
    'Hoy': 'Today',
    'Aún no tienes cuentas': 'You have no accounts yet',
  },
  pt: {
    'Guardar': 'Salvar',
    'Cancelar': 'Cancelar',
    'Eliminar': 'Excluir',
    'Cerrar': 'Fechar',
    'Buscar': 'Buscar',
    'Añadir': 'Adicionar',
    'Nuevo': 'Novo',
    'Editar': 'Editar',
    'Atrás': 'Voltar',
    'Siguiente': 'Próximo',
    'Continuar': 'Continuar',
    'Hecho': 'Concluído',
    'Hoy': 'Hoje',
    'Aún no tienes cuentas': 'Você ainda não tem contas',
  },
  fr: {
    'Guardar': 'Enregistrer',
    'Cancelar': 'Annuler',
    'Eliminar': 'Supprimer',
    'Cerrar': 'Fermer',
    'Buscar': 'Rechercher',
    'Añadir': 'Ajouter',
    'Nuevo': 'Nouveau',
    'Editar': 'Modifier',
    'Atrás': 'Retour',
    'Siguiente': 'Suivant',
    'Continuar': 'Continuer',
    'Hecho': 'Terminé',
    'Hoy': "Aujourd'hui",
    'Aún no tienes cuentas': "Vous n'avez pas encore de comptes",
  },
};

const keys = Object.keys(data).filter((key) =>
  ['en', 'pt', 'fr'].some((language) => !data[key][language]),
);

async function translateChunk(texts, target) {
  const params = new URLSearchParams({ client: 'gtx', sl: 'es', tl: target, format: 'text' });
  for (const text of texts) params.append('q', text);
  const url = `https://translate.googleapis.com/translate_a/t?${params.toString()}`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      if (Array.isArray(json)) return json;
      if (typeof json === 'string') return [json];
      throw new Error('Unexpected response');
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  return [];
}

const chunkSize = 40;
for (const language of ['en', 'pt', 'fr']) {
  for (let index = 0; index < keys.length; index += chunkSize) {
    const chunk = keys.slice(index, index + chunkSize);
    const texts = chunk.map((key) => data[key].es);
    const translations = await translateChunk(texts, language);
    chunk.forEach((key, position) => {
      const original = data[key].es;
      const value = OVERRIDES[language]?.[original] ?? translations[position] ?? '';
      data[key][language] = value;
    });
    process.stdout.write(`${language}: ${Math.min(index + chunkSize, keys.length)}/${keys.length}\n`);
  }
}

const missing = keys.filter((key) => ['en', 'pt', 'fr'].some((language) => !data[key][language]));
writeFileSync(partialPath, `${JSON.stringify(data, null, 2)}\n`);
console.log(`\nTraducidas ${keys.length} claves. Sin traducir: ${missing.length}.`);
if (missing.length) console.log(missing.slice(0, 20).join('\n'));
