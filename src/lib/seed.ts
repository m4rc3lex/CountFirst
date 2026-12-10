import type { AppData, Category, Settings } from '../types';
import { APP_VERSION } from '../types';
import { newId } from './id';
import { todayISO } from './dates';

interface SeedCategory {
  name: string;
  icon: string;
  color: string;
}

const EXPENSE_SEED: SeedCategory[] = [
  { name: 'Alimentación', icon: 'utensils', color: '#f97316' },
  { name: 'Restaurantes', icon: 'coffee', color: '#f59e0b' },
  { name: 'Vivienda', icon: 'home', color: '#6366f1' },
  { name: 'Suministros', icon: 'zap', color: '#eab308' },
  { name: 'Transporte', icon: 'car', color: '#0ea5e9' },
  { name: 'Salud', icon: 'heart-pulse', color: '#f43f5e' },
  { name: 'Ocio', icon: 'gamepad-2', color: '#8b5cf6' },
  { name: 'Compras', icon: 'shopping-bag', color: '#ec4899' },
  { name: 'Educación', icon: 'graduation-cap', color: '#14b8a6' },
  { name: 'Viajes', icon: 'plane', color: '#06b6d4' },
  { name: 'Seguros', icon: 'shield', color: '#64748b' },
  { name: 'Impuestos', icon: 'receipt', color: '#ef4444' },
  { name: 'Mascotas', icon: 'paw-print', color: '#84cc16' },
  { name: 'Otros gastos', icon: 'shapes', color: '#94a3b8' },
];

const INCOME_SEED: SeedCategory[] = [
  { name: 'Nómina', icon: 'briefcase', color: '#10b981' },
  { name: 'Freelance', icon: 'hand-coins', color: '#14b8a6' },
  { name: 'Inversiones', icon: 'trending-up', color: '#22c55e' },
  { name: 'Regalos', icon: 'gift', color: '#ec4899' },
  { name: 'Otros ingresos', icon: 'circle-dollar-sign', color: '#8b5cf6' },
];

export function defaultSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    baseCurrency: 'EUR',
    locale: 'es-ES',
    theme: 'system',
    weekStartsOn: 1,
    onboarded: false,
    createdAt: new Date().toISOString(),
    lastBackupAt: null,
    autoDownloadBackup: false,
    ...overrides,
  };
}

function seedCategories(): Category[] {
  const rows: Category[] = [];
  EXPENSE_SEED.forEach((c, index) =>
    rows.push({
      id: newId(),
      name: c.name,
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
      name: c.name,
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
  return {
    app: 'countfirst',
    version: APP_VERSION,
    settings: defaultSettings(settingsOverrides),
    accounts: [],
    categories: seedCategories(),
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
    locale: current?.locale ?? 'es-ES',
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
