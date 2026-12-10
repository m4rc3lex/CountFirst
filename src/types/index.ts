export type ID = string;

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccountType = 'cash' | 'bank' | 'savings' | 'credit' | 'investment' | 'other';

export type CategoryKind = 'income' | 'expense';

export type TransactionKind = 'income' | 'expense' | 'transfer';

export type Frequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';

export type DebtType = 'debt' | 'receivable';

export interface Settings {
  baseCurrency: string;
  locale: string;
  theme: ThemeMode;
  weekStartsOn: 0 | 1;
  onboarded: boolean;
  createdAt: string;
  lastBackupAt: string | null;
  /** Fallback for browsers without the File System Access API. */
  autoDownloadBackup: boolean;
}

export interface Account {
  id: ID;
  name: string;
  type: AccountType;
  currency: string;
  initialBalance: number;
  color: string;
  icon: string;
  archived: boolean;
  notes?: string;
  createdAt: string;
}

export interface Category {
  id: ID;
  name: string;
  kind: CategoryKind;
  parentId: ID | null;
  color: string;
  icon: string;
  order: number;
}

export interface Tag {
  id: ID;
  name: string;
  color: string;
}

export interface Transaction {
  id: ID;
  date: string;
  accountId: ID;
  kind: TransactionKind;
  /** Always positive. Direction is given by `kind` and, for transfers, `transferDirection`. */
  amount: number;
  categoryId: ID | null;
  payee: string;
  notes: string;
  tags: ID[];
  /** Transfers: shared id for both legs. */
  transferId?: ID;
  transferPeerId?: ID;
  transferDirection?: 'out' | 'in';
  /** Amount credited to the destination account (after conversion). */
  transferAmount?: number;
  fee?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: ID;
  categoryId: ID;
  /** YYYY-MM */
  month: string;
  limit: number;
  rollover: boolean;
}

export interface RecurringRule {
  id: ID;
  name: string;
  accountId: ID;
  kind: 'income' | 'expense' | 'transfer';
  amount: number;
  toAccountId?: ID | null;
  toAmount?: number | null;
  categoryId: ID | null;
  payee: string;
  notes: string;
  tags: ID[];
  frequency: Frequency;
  interval: number;
  startDate: string;
  endDate: string | null;
  nextDate: string;
  lastPostedDate: string | null;
  autoPost: boolean;
  active: boolean;
  createdAt: string;
}

export interface Goal {
  id: ID;
  name: string;
  targetAmount: number;
  currency: string;
  accountId: ID | null;
  deadline: string | null;
  color: string;
  icon: string;
  archived: boolean;
  createdAt: string;
}

export interface GoalContribution {
  id: ID;
  goalId: ID;
  date: string;
  amount: number;
  note: string;
}

export interface Debt {
  id: ID;
  type: DebtType;
  counterparty: string;
  principal: number;
  currency: string;
  interestRate: number | null;
  startDate: string;
  dueDate: string | null;
  accountId: ID | null;
  notes: string;
  status: 'open' | 'closed';
  createdAt: string;
}

export interface DebtPayment {
  id: ID;
  debtId: ID;
  date: string;
  amount: number;
  note: string;
  transactionId: ID | null;
}

export interface ExchangeRate {
  id: ID;
  date: string;
  from: string;
  to: string;
  rate: number;
  note?: string;
}

export interface AppData {
  app: 'countfirst';
  version: number;
  settings: Settings;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  tags: Tag[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  goalContributions: GoalContribution[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  exchangeRates: ExchangeRate[];
}

export const APP_VERSION = 1;

export const ACCOUNT_TYPES: {
  value: AccountType;
  label: string;
  icon: string;
  hint: string;
}[] = [
  { value: 'bank', label: 'Cuenta bancaria', icon: 'landmark', hint: 'Cuenta corriente' },
  { value: 'savings', label: 'Ahorro', icon: 'piggy-bank', hint: 'Hucha o cuenta de ahorro' },
  { value: 'credit', label: 'Tarjeta de crédito', icon: 'credit-card', hint: 'Saldo negativo = deuda' },
  { value: 'cash', label: 'Efectivo', icon: 'banknote', hint: 'Dinero en mano' },
  { value: 'investment', label: 'Inversión', icon: 'trending-up', hint: 'Fondos, bolsa, cripto…' },
  { value: 'other', label: 'Otra', icon: 'wallet', hint: 'Cualquier otra cuenta' },
];
