#!/usr/bin/env node
// Post-processing pass for the machine-translated strings:
//  - collapses whitespace so multi-line JSX sources do not leak indentation
//  - applies a finance glossary so terms stay consistent across the app
//  - lets us override the worst machine translations by key
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'src/i18n/partials/auto-extracted.json';
const data = JSON.parse(readFileSync(path, 'utf8'));

// Spanish source -> better translations than the generic engine produced.
const OVERRIDES = {
  'accounts.archivar': { en: 'Archive', fr: 'Archiver', pt: 'Arquivar' },
  'accounts.archivar-cuenta': {
    en: 'Archive account',
    fr: 'Archiver le compte',
    pt: 'Arquivar conta',
  },
  'accounts.convertidas-a': {
    en: '· converted to',
    fr: '· converties en',
    pt: '· convertidas para',
  },
  'budgets.arrastrar-sobrante': {
    en: 'Carry over surplus',
    fr: "Reporter l'excédent",
    pt: 'Transferir sobra',
  },
  'budgets.al-limite': { en: 'At the limit', fr: 'À la limite', pt: 'No limite' },
  'dash.tu-resumen-de': { en: 'Your summary for', fr: 'Votre résumé de', pt: 'O seu resumo de' },
  'goals.aportado': { en: 'Contributed', fr: 'Versé', pt: 'Contribuído' },
  'goals.aportar': { en: 'Contribute', fr: 'Verser', pt: 'Contribuir' },
  'goals.aportacion': { en: 'Contribution', fr: 'Versement', pt: 'Contribuição' },
  'reports.balance': { en: 'Balance', fr: 'Solde', pt: 'Saldo' },
  'tx.balance': { en: 'Balance', fr: 'Solde', pt: 'Saldo' },
  'dash.patrimonio-neto': { en: 'Net worth', fr: 'Patrimoine net', pt: 'Patrimônio líquido' },
  'accounts.patrimonio-neto': { en: 'Net worth', fr: 'Patrimoine net', pt: 'Patrimônio líquido' },
  'dash.proximos-recurrentes': { en: 'Upcoming recurring', fr: 'Prochaines récurrences', pt: 'Recorrências próximas' },
  'recurringPage.proximo-movimiento-programado': { en: 'Next scheduled transaction:', fr: 'Prochaine transaction programmée :', pt: 'Próximo movimento programado:' },
  'recurringPage.sin-movimientos-recurrentes': { en: 'No recurring transactions', fr: 'Aucune transaction récurrente', pt: 'Nenhum movimento recorrente' },
  'recurringPage.proximo': { en: 'Next:', fr: 'Prochain :', pt: 'Próximo:' },
  'dash.movimiento-registrado': { en: 'Transaction recorded', fr: 'Transaction enregistrée', pt: 'Movimento registado' },
  'txform.movimiento-actualizado': { en: 'Transaction updated', fr: 'Transaction mise à jour', pt: 'Movimento atualizado' },
  'tx.movimiento-eliminado': { en: 'Transaction deleted', fr: 'Transaction supprimée', pt: 'Movimento excluído' },
  'data.exportar-movimientos': { en: 'Export transactions', fr: 'Exporter les transactions', pt: 'Exportar movimentos' },
  'data.movimientos-exportados': { en: 'Transactions exported', fr: 'Transactions exportées', pt: 'Movimentos exportados' },
  'categories.movimientos-quedaran-sin-categoria-y-sus-presupu': {
    en: 'transactions will be left without a category and their associated budgets will also be deleted. Subcategories move up one level.',
    fr: 'Les transactions ne seront pas catégorisées et leurs budgets associés seront également supprimés. Les sous-catégories passeront au niveau supérieur.',
    pt: 'Os movimentos ficarão sem categoria e os orçamentos associados também serão excluídos. As subcategorias passarão para o nível superior.',
  },
  'budgets.el-presupuesto-se-eliminara-de-este-mes-los-movi': {
    en: 'The budget will be removed from this month. Transactions will not be affected.',
    fr: 'Le budget sera supprimé à partir de ce mois-ci. Les transactions ne seront pas affectées.',
    pt: 'O orçamento será retirado a partir deste mês. Os movimentos não serão afetados.',
  },
  'dash.evolucion-del-patrimonio': { en: 'Net worth evolution', fr: 'Évolution du patrimoine', pt: 'Evolução do patrimônio' },
  'debts.tipo': { en: 'Type', fr: 'Type', pt: 'Tipo' },
  'import.leyendo-archivo': { en: 'Reading file…', fr: 'Lecture du fichier…', pt: 'Lendo arquivo…' },
  'import.arrastra-o-selecciona-un-archivo-csv': {
    en: 'Drag or select a CSV file',
    fr: 'Faites glisser ou sélectionnez un fichier CSV',
    pt: 'Arraste ou selecione um arquivo CSV',
  },
  'restore.selecciona-un-archivo': {
    en: 'Select a file',
    fr: 'Sélectionnez un fichier',
    pt: 'Selecione um arquivo',
  },
  'restore.elegir-archivo': { en: 'Choose file', fr: 'Choisir un fichier', pt: 'Escolher arquivo' },
  'data.elegir-archivo-y-activar': {
    en: 'Choose file and enable',
    fr: 'Choisissez le fichier et activez',
    pt: 'Escolher arquivo e ativar',
  },
  'data.cambiar-archivo': { en: 'Change file', fr: 'Changer de fichier', pt: 'Alterar arquivo' },
  'tx.registrar': { en: 'Record', fr: 'Enregistrer', pt: 'Registrar' },
  'recurringPage.recurrencia-eliminada': {
    en: 'Recurring transaction deleted',
    fr: 'Récurrence supprimée',
    pt: 'Recorrência excluída',
  },
  'recurringPage.recurrencia-actualizada': {
    en: 'Recurring transaction updated',
    fr: 'Récurrence mise à jour',
    pt: 'Recorrência atualizada',
  },
  'recurringPage.recurrencia-creada': {
    en: 'Recurring transaction created',
    fr: 'Récurrence créée',
    pt: 'Recorrência criada',
  },
};

// Strings that must never be translated (brand and technical names).
const KEEP_AS_IS = [/^(edge|chrome|firefox|safari|opera|brave|samsung internet)$/i];

const ARCHIVE_VERB = /(archivar|archivada|archivadas|archivado|archivarla|archivarlo|archívala|archivéis)/i;

function fixEnglish(es, value) {
  let out = value;
  if (/presupuesto/i.test(es)) {
    out = out
      .replace(/\bquotes\b/gi, (m) => (m[0] === 'Q' ? 'Budgets' : 'budgets'))
      .replace(/\bquote\b/gi, (m) => (m[0] === 'Q' ? 'Budget' : 'budget'));
  }
  if (ARCHIVE_VERB.test(es)) {
    out = out
      .replace(/\bFiled\b/g, 'Archived')
      .replace(/\bfiled\b/g, 'archived')
      .replace(/\bFile it\b/g, 'Archive it')
      .replace(/\bfile it\b/g, 'archive it')
      .replace(/\bFiles\b/g, 'Archives')
      .replace(/\bfiles\b/g, 'archives')
      .replace(/\bFile\b/g, 'Archive')
      .replace(/\bfile\b/g, 'archive');
  } else if (/archivo/i.test(es)) {
    out = out
      .replace(/\bArchives\b/g, 'Files')
      .replace(/\barchives\b/g, 'files')
      .replace(/\bArchive\b/g, 'File')
      .replace(/\barchive\b/g, 'file');
  }
  if (/movimiento/i.test(es)) {
    out = out
      .replace(/\bMovements\b/g, 'Transactions')
      .replace(/\bmovements\b/g, 'transactions')
      .replace(/\bMovement\b/g, 'Transaction')
      .replace(/\bmovement\b/g, 'transaction');
  }
  if (/patrimonio/i.test(es)) {
    out = out.replace(/\bnet heritage\b/gi, 'net worth').replace(/\bHeritage\b/g, 'Net worth').replace(/\bheritage\b/g, 'net worth');
  }
  if (/formulario/i.test(es)) out = out.replace(/\bforms\b/gi, 'forms');
  if (/historial/i.test(es)) out = out.replace(/\bhistory\b/gi, 'history');
  out = out.replace(/\ba archive\b/g, 'a file').replace(/\bA archive\b/g, 'A file');
  return out;
}

function fixFrench(es, value) {
  let out = value;
  if (/presupuesto/i.test(es)) out = out.replace(/\bdevis\b/gi, (m) => (m[0] === 'D' ? 'Budget' : 'budget'));
  if (/saldo|equilibrio/i.test(es)) {
    out = out.replace(/équilibre(s)?/gi, (m, s) => (m[0] === 'É' ? 'Solde' : 'solde') + (s ?? ''));
  }
  if (ARCHIVE_VERB.test(es)) {
    out = out
      .replace(/Déposé/g, 'Archivé')
      .replace(/déposé/g, 'archivé')
      .replace(/Déposez/g, 'Archivez')
      .replace(/déposez/g, 'archivez')
      .replace(/Déposer/g, 'Archiver')
      .replace(/déposer/g, 'archiver');
  }
  if (/movimiento/i.test(es)) {
    out = out
      .replace(/\bMouvements\b/g, 'Transactions')
      .replace(/\bmouvements\b/g, 'transactions')
      .replace(/\bMouvement\b/g, 'Transaction')
      .replace(/\bmouvement\b/g, 'transaction');
  }
  out = out
    .replace(/\bCryptage\b/g, 'Chiffrement')
    .replace(/\bcryptage\b/g, 'chiffrement')
    .replace(/\bNouveau transaction\b/g, 'Nouvelle transaction')
    .replace(/\bnouveau transaction\b/g, 'nouvelle transaction')
    .replace(/\bNouveaux transactions\b/g, 'Nouvelles transactions')
    .replace(/\bDerniers transactions\b/g, 'Dernières transactions')
    .replace(/\bderniers transactions\b/g, 'dernières transactions')
    .replace(/\bUn transaction\b/g, 'Une transaction')
    .replace(/\bun transaction\b/g, 'une transaction')
    .replace(/\bCe transaction\b/g, 'Cette transaction')
    .replace(/\bce transaction\b/g, 'cette transaction')
    .replace(/\bAucun transaction\b/g, 'Aucune transaction')
    .replace(/\baucun transaction\b/g, 'aucune transaction')
    .replace(/\bLe transaction\b/g, 'La transaction')
    .replace(/\ble transaction\b/g, 'la transaction')
    .replace(/\bdu transaction\b/g, 'de la transaction')
    .replace(/\bDes transactions\b/g, 'Des transactions');
  if (/formulario/i.test(es)) out = out.replace(/\bformes\b/g, 'formulaires').replace(/\bFormes\b/g, 'Formulaires');
  if (/historial/i.test(es)) out = out.replace(/\bhistoire\b/g, 'historique').replace(/\bHistoire\b/g, 'Historique');
  return out;
}

function fixPortuguese(es, value) {
  let out = value;
  if (/presupuesto/i.test(es)) out = out.replace(/cotações/gi, 'orçamentos').replace(/cotação/gi, 'orçamento');
  if (/saldo/i.test(es)) out = out.replace(/equilíbrio(s)?/gi, (m, s) => (m[0] === 'E' ? 'Saldo' : 'saldo') + (s ?? ''));
  if (ARCHIVE_VERB.test(es)) out = out.replace(/\bdepositar\b/gi, 'arquivar').replace(/\bdeposite\b/gi, 'arquive');
  if (/formulario/i.test(es)) out = out.replace(/\bformas\b/g, 'formulários').replace(/\bFormas\b/g, 'Formulários');
  if (/historial/i.test(es)) out = out.replace(/\bhistória\b/g, 'histórico').replace(/\bHistória\b/g, 'Histórico');
  return out;
}

let changed = 0;
for (const [key, entry] of Object.entries(data)) {
  if (!entry.es) continue;
  const normalized = entry.es.replace(/\s+/g, ' ').trim();
  if (normalized !== entry.es) {
    entry.es = normalized;
    // The existing translations were built from the broken spacing: retranslate.
    entry.en = '';
    entry.pt = '';
    entry.fr = '';
    changed += 1;
  }
  if (KEEP_AS_IS.some((pattern) => pattern.test(entry.es))) {
    entry.en = entry.es;
    entry.pt = entry.es;
    entry.fr = entry.es;
    continue;
  }
  const override = OVERRIDES[key];
  if (override) Object.assign(entry, override);
  if (entry.en) entry.en = fixEnglish(entry.es, entry.en).replace(/\s+/g, ' ').trim();
  if (entry.pt) entry.pt = fixPortuguese(entry.es, entry.pt).replace(/\s+/g, ' ').trim();
  if (entry.fr) entry.fr = fixFrench(entry.es, entry.fr).replace(/\s+/g, ' ').trim();
}

writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Normalizadas ${changed} cadenas multilínea y aplicado el glosario.`);
