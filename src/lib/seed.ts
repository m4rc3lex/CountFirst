import type { AppData, Category, Settings } from '../types';
import { APP_VERSION } from '../types';
import { newId } from './id';
import { todayISO } from './dates';
import {
  DEFAULT_LOCALE,
  DEFAULT_LANGUAGE,
  detectLanguage,
  detectLocale,
  languageFromLocale,
  type Language,
} from '../i18n/config';
import { getActiveLanguage, translate } from '../i18n';
import { isLanguage, localeForLanguage } from '../i18n/config';

interface SeedCategory {
  key: string;
  icon: string;
  color: string;
}

const EXPENSE_SEED: SeedCategory[] = [
  { key: 'seed.food', icon: 'utensils', color: '#f97316' },
  { key: 'seed.restaurants', icon: 'coffee', color: '#f59e0b' },
  { key: 'seed.housing', icon: 'home', color: '#6366f1' },
  { key: 'seed.utilities', icon: 'zap', color: '#eab308' },
  { key: 'seed.transport', icon: 'car', color: '#0ea5e9' },
  { key: 'seed.health', icon: 'heart-pulse', color: '#f43f5e' },
  { key: 'seed.leisure', icon: 'gamepad-2', color: '#8b5cf6' },
  { key: 'seed.shopping', icon: 'shopping-bag', color: '#ec4899' },
  { key: 'seed.education', icon: 'graduation-cap', color: '#14b8a6' },
  { key: 'seed.travel', icon: 'plane', color: '#06b6d4' },
  { key: 'seed.insurance', icon: 'shield', color: '#64748b' },
  { key: 'seed.taxes', icon: 'receipt', color: '#ef4444' },
  { key: 'seed.pets', icon: 'paw-print', color: '#84cc16' },
  { key: 'seed.otherExpense', icon: 'shapes', color: '#94a3b8' },
];

const INCOME_SEED: SeedCategory[] = [
  { key: 'seed.salary', icon: 'briefcase', color: '#10b981' },
  { key: 'seed.freelance', icon: 'hand-coins', color: '#14b8a6' },
  { key: 'seed.investments', icon: 'trending-up', color: '#22c55e' },
  { key: 'seed.gifts', icon: 'gift', color: '#ec4899' },
  { key: 'seed.otherIncome', icon: 'circle-dollar-sign', color: '#8b5cf6' },
];

export function defaultSettings(overrides: Partial<Settings> = {}): Settings {
  const language = overrides.language ?? detectLanguage();
  return {
    baseCurrency: 'EUR',
    language,
    locale:
      overrides.locale ??
      (overrides.language ? localeForLanguage(overrides.language) : detectLocale(language)),
    theme: 'system',
    weekStartsOn: 1,
    onboarded: false,
    createdAt: new Date().toISOString(),
    lastBackupAt: null,
    autoDownloadBackup: false,
    ...overrides,
  };
}

function seedCategories(language: Language): Category[] {
  const rows: Category[] = [];
  EXPENSE_SEED.forEach((c, index) =>
    rows.push({
      id: newId(),
      name: translate(language, c.key),
      kind: 'expense',
      parentId: null,
      color: c.color,
      icon: c.icon,
      order: index,
    }),
  );
  INCOME_SEED.forEach((c, index) =>
    rows.push({
      id: newId(),
      name: translate(language, c.key),
      kind: 'income',
      parentId: null,
      color: c.color,
      icon: c.icon,
      order: index,
    }),
  );
  return rows;
}

export function createEmptyData(settingsOverrides: Partial<Settings> = {}): AppData {
  const settings = defaultSettings(settingsOverrides);
  return {
    app: 'countfirst',
    version: APP_VERSION,
    settings,
    accounts: [],
    categories: seedCategories(settings.language),
    transactions: [],
    tags: [],
    budgets: [],
    recurring: [],
    goals: [],
    goalContributions: [],
    debts: [],
    debtPayments: [],
    exchangeRates: [],
  };
}

/** Factory reset: same as an empty install, keeping the chosen base currency. */
export function createResetData(current?: Settings): AppData {
  return createEmptyData({
    baseCurrency: current?.baseCurrency ?? 'EUR',
    language: current?.language ?? getActiveLanguage(),
    locale: current?.locale ?? DEFAULT_LOCALE,
    theme: current?.theme ?? 'system',
    weekStartsOn: current?.weekStartsOn ?? 1,
    onboarded: current?.onboarded ?? false,
  });
}

export function ensureDataShape(input: Partial<AppData> | null | undefined): AppData {
  const base = createEmptyData();
  if (!input || typeof input !== 'object') return base;
  const settings: Settings = {
    ...base.settings,
    ...(input.settings ?? {}),
  };
  if (!isLanguage(settings.language)) {
    settings.language = languageFromLocale(settings.locale ?? DEFAULT_LOCALE);
  }
  if (!settings.locale) settings.locale = DEFAULT_LOCALE;
  if (!settings.language) settings.language = DEFAULT_LANGUAGE;
  return {
    app: 'countfirst',
    version: APP_VERSION,
    settings,
    accounts: Array.isArray(input.accounts) ? input.accounts : [],
    categories:
      Array.isArray(input.categories) && input.categories.length > 0
        ? input.categories
        : base.categories,
    transactions: Array.isArray(input.transactions) ? input.transactions : [],
    tags: Array.isArray(input.tags) ? input.tags : [],
    budgets: Array.isArray(input.budgets) ? input.budgets : [],
    recurring: Array.isArray(input.recurring) ? input.recurring : [],
    goals: Array.isArray(input.goals) ? input.goals : [],
    goalContributions: Array.isArray(input.goalContributions) ? input.goalContributions : [],
    debts: Array.isArray(input.debts) ? input.debts : [],
    debtPayments: Array.isArray(input.debtPayments) ? input.debtPayments : [],
    exchangeRates: Array.isArray(input.exchangeRates) ? input.exchangeRates : [],
  };
}

export function freshCreatedAt(): string {
  return todayISO();
}
