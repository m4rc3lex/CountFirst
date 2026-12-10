import { create } from 'zustand';
import { db, VAULT_KEY, type VaultRow } from '../db/database';
import type { AppData, RecurringRule, Settings, Transaction } from '../types';
import { APP_VERSION } from '../types';
import { createEmptyData, createResetData, ensureDataShape } from '../lib/seed';
import {
  createSaltAndKey,
  decryptWithKey,
  deriveKeyFromSalt,
  encryptWithKey,
} from '../lib/crypto';
import { newId } from '../lib/id';
import { advancePast, dueDates, pendingRecurring } from '../lib/recurring';
import { todayISO } from '../lib/dates';
import { toast } from './useToast';
import {
  cancelScheduledAutoBackup,
  disableAutoBackup,
  flushAutoBackup,
  readAutoBackupFile,
  scheduleAutoBackup,
  writeAutoBackup,
} from '../lib/autoBackup';
import { inspectBackupJson } from '../lib/backup';
import { applyLocale, readStoredLocale, tActive } from '../i18n';

export type AppStatus = 'loading' | 'locked' | 'unlocked' | 'error';

export interface TransferInput {
  transferId?: string;
  date: string;
  fromAccountId: string;
  toAccountId: string;
  fromAmount: number;
  toAmount?: number;
  fee?: number;
  notes?: string;
}

interface AppStore {
  status: AppStatus;
  data: AppData | null;
  encrypted: boolean;
  cryptoKey: CryptoKey | null;
  error: string | null;
  /** True when the lock screen is asking for the password of a recovered backup. */
  recoveryMode: boolean;
  init: () => Promise<void>;
  unlock: (password: string) => Promise<boolean>;
  lock: () => Promise<void>;
  enableEncryption: (password: string) => Promise<void>;
  disableEncryption: (password: string) => Promise<boolean>;
  changePassword: (password: string) => Promise<void>;
  wipeAndReset: () => Promise<void>;
  mutate: (recipe: (draft: AppData) => void) => void;
  restoreBackup: (
    data: AppData,
    encryption?: { key: CryptoKey; salt: string } | null,
  ) => void;
  resetData: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  flush: () => Promise<void>;
  writeAutoBackupNow: () => Promise<boolean>;
  upsertTransfer: (input: TransferInput) => void;
  deleteTransfer: (transferId: string) => void;
  deleteTransaction: (id: string) => void;
  deleteAccount: (id: string) => void;
  deleteCategory: (id: string) => void;
  deleteTag: (id: string) => void;
  deleteGoal: (id: string) => void;
  deleteDebt: (id: string) => void;
  postRecurring: (ruleId: string) => number;
  runAutoPost: () => void;
  skipRecurring: (ruleId: string) => void;
}

let initPromise: Promise<void> | null = null;
let salt: string | null = null;
let pendingVault: VaultRow | null = null;
let pendingRestore = false;
let writeChain: Promise<void> = Promise.resolve();

function addRecurringTransactions(data: AppData, rule: RecurringRule, date: string): void {
  const now = new Date().toISOString();
  if (rule.kind === 'transfer') {
    if (!rule.toAccountId) return;
    const transferId = newId();
    const outId = newId();
    const inId = newId();
    const toAmount = rule.toAmount ?? rule.amount;
    data.transactions.push({
      id: outId,
      date,
      accountId: rule.accountId,
      kind: 'transfer',
      amount: rule.amount,
      transferId,
      transferPeerId: inId,
      transferDirection: 'out',
      transferAmount: toAmount,
      fee: 0,
      categoryId: null,
      payee: rule.payee,
      notes: rule.notes,
      tags: rule.tags,
      createdAt: now,
      updatedAt: now,
    });
    data.transactions.push({
      id: inId,
      date,
      accountId: rule.toAccountId,
      kind: 'transfer',
      amount: toAmount,
      transferId,
      transferPeerId: outId,
      transferDirection: 'in',
      transferAmount: toAmount,
      fee: 0,
      categoryId: null,
      payee: rule.payee,
      notes: rule.notes,
      tags: rule.tags,
      createdAt: now,
      updatedAt: now,
    });
    return;
  }
  data.transactions.push({
    id: newId(),
    date,
    accountId: rule.accountId,
    kind: rule.kind,
    amount: rule.amount,
    categoryId: rule.categoryId,
    payee: rule.payee,
    notes: rule.notes,
    tags: rule.tags,
    createdAt: now,
    updatedAt: now,
  });
}

export const useAppStore = create<AppStore>((set, get) => {
  const enqueueWrite = (
    snapshot: AppData,
    encrypted: boolean,
    key: CryptoKey | null,
    saltValue: string | null,
  ): Promise<void> => {
    writeChain = writeChain
      .then(async () => {
        const plain = JSON.stringify(snapshot);
        if (encrypted) {
          if (!key || !saltValue) throw new Error(tActive('store.noKey'));
          const payload = await encryptWithKey(plain, key);
          await db.vault.put({
            key: VAULT_KEY,
            version: APP_VERSION,
            encrypted: true,
            salt: saltValue,
            payload,
            updatedAt: Date.now(),
          });
        } else {
          await db.vault.put({
            key: VAULT_KEY,
            version: APP_VERSION,
            encrypted: false,
            payload: plain,
            updatedAt: Date.now(),
          });
        }
        scheduleAutoBackup(snapshot, {
          encrypted,
          key,
          salt: saltValue,
        });
      })
      .catch((err) => {
        console.error(tActive('store.error-guardando-los-datos'), err);
        set({ error: tActive('store.saveFailed') });
      });
    return writeChain;
  };

  const persistCurrent = (snapshot?: AppData): Promise<void> => {
    const data = snapshot ?? get().data;
    if (!data) return writeChain;
    return enqueueWrite(data, get().encrypted, get().cryptoKey, salt);
  };

  return {
    status: 'loading',
    data: null,
    encrypted: false,
    cryptoKey: null,
    error: null,
    recoveryMode: false,

    init: async () => {
      if (initPromise) return initPromise;
      initPromise = (async () => {
        try {
          const stored = readStoredLocale();
          if (stored) applyLocale(stored.language, stored.locale, false);
          const row = await db.vault.get(VAULT_KEY);
          if (!row) {
            // A missing vault can mean that browser storage was cleared. If an
            // automatic backup file is still accessible, recover it first.
            const auto = await readAutoBackupFile();
            if (auto) {
              try {
                const payload = inspectBackupJson(auto.text);
                if (payload.kind === 'plain') {
                  await db.vault.put({
                    key: VAULT_KEY,
                    version: APP_VERSION,
                    encrypted: false,
                    payload: JSON.stringify(payload.data),
                    updatedAt: Date.now(),
                  });
                  applyLocale(payload.data.settings.language, payload.data.settings.locale);
                  set({
                    status: 'unlocked',
                    data: payload.data,
                    encrypted: false,
                    cryptoKey: null,
                    error: null,
                    recoveryMode: false,
                  });
                  toast.success(
                    tActive('store.backupRestored'),
                    tActive('store.backupRestoredFile', { name: auto.name }),
                  );
                  return;
                }
                // Encrypted backups need the password, so show the lock screen.
                pendingVault = {
                  key: VAULT_KEY,
                  version: APP_VERSION,
                  encrypted: true,
                  salt: payload.salt,
                  payload: payload.payload,
                  updatedAt: Date.now(),
                };
                pendingRestore = true;
                set({
                  status: 'locked',
                  data: null,
                  encrypted: true,
                  cryptoKey: null,
                  error: null,
                  recoveryMode: true,
                });
                return;
              } catch (err) {
                console.error(tActive('store.no-se-pudo-leer-la-copia-automatica'), err);
              }
            }

            const data = createEmptyData();
            applyLocale(data.settings.language, data.settings.locale);
            await db.vault.put({
              key: VAULT_KEY,
              version: APP_VERSION,
              encrypted: false,
              payload: JSON.stringify(data),
              updatedAt: Date.now(),
            });
            set({
              status: 'unlocked',
              data,
              encrypted: false,
              cryptoKey: null,
              error: null,
              recoveryMode: false,
            });
            return;
          }
          if (row.encrypted) {
            pendingVault = row;
            set({ status: 'locked', data: null, encrypted: true, cryptoKey: null, error: null });
            return;
          }
          const data = ensureDataShape(JSON.parse(row.payload) as AppData);
          applyLocale(data.settings.language, data.settings.locale);
          set({ status: 'unlocked', data, encrypted: false, cryptoKey: null, error: null });
        } catch (err) {
          console.error(err);
          set({
            status: 'error',
            error: tActive('store.readFailed'),
          });
        }
      })();
      return initPromise;
    },

    unlock: async (password) => {
      const row = pendingVault ?? (await db.vault.get(VAULT_KEY));
      if (!row || !row.encrypted || !row.salt) {
        set({ error: tActive('store.vaultUnavailable') });
        return false;
      }
      try {
        const key = await deriveKeyFromSalt(password, row.salt);
        const plain = await decryptWithKey(row.payload, key);
        const data = ensureDataShape(JSON.parse(plain) as AppData);
        const restored = pendingRestore;
        salt = row.salt;
        pendingVault = null;
        pendingRestore = false;
        applyLocale(data.settings.language, data.settings.locale);
        if (restored) {
          await enqueueWrite(data, true, key, row.salt);
          toast.success(
            tActive('store.backupRestored'),
            tActive('store.backupRestoredEncrypted'),
          );
        }
        set({
          status: 'unlocked',
          data,
          cryptoKey: key,
          encrypted: true,
          error: null,
          recoveryMode: false,
        });
        return true;
      } catch {
        set({ error: tActive('store.wrongPassword') });
        return false;
      }
    },

    lock: async () => {
      if (!get().encrypted) return;
      await persistCurrent();
      pendingVault = (await db.vault.get(VAULT_KEY)) ?? null;
      set({ status: 'locked', data: null, cryptoKey: null, error: null });
    },

    enableEncryption: async (password) => {
      const data = get().data;
      if (!data) return;
      const { salt: newSalt, key } = await createSaltAndKey(password);
      salt = newSalt;
      await enqueueWrite(data, true, key, newSalt);
      set({ encrypted: true, cryptoKey: key, error: null });
      toast.success(tActive('store.encryptionOn'), tActive('store.encryptionOnDetail'));
    },

    disableEncryption: async (password) => {
      const row = await db.vault.get(VAULT_KEY);
      if (!row?.encrypted || !row.salt) {
        set({ encrypted: false, cryptoKey: null });
        salt = null;
        return true;
      }
      try {
        const key = await deriveKeyFromSalt(password, row.salt);
        await decryptWithKey(row.payload, key);
      } catch {
        return false;
      }
      salt = null;
      set({ encrypted: false, cryptoKey: null });
      await enqueueWrite(get().data as AppData, false, null, null);
      toast.success(tActive('store.encryptionOff'), tActive('store.encryptionOffDetail'));
      return true;
    },

    changePassword: async (password) => {
      const data = get().data;
      if (!data) return;
      const { salt: newSalt, key } = await createSaltAndKey(password);
      salt = newSalt;
      await enqueueWrite(data, true, key, newSalt);
      set({ encrypted: true, cryptoKey: key, error: null });
      toast.success(tActive('store.passwordUpdated'));
    },

    wipeAndReset: async () => {
      cancelScheduledAutoBackup();
      try {
        await disableAutoBackup();
      } catch (err) {
        console.error(tActive('store.no-se-pudo-desactivar-la-copia-automatica'), err);
      }
      const data = createResetData(get().data?.settings);
      applyLocale(data.settings.language, data.settings.locale);
      pendingVault = null;
      pendingRestore = false;
      salt = null;
      await db.vault.put({
        key: VAULT_KEY,
        version: APP_VERSION,
        encrypted: false,
        payload: JSON.stringify(data),
        updatedAt: Date.now(),
      });
      set({
        status: 'unlocked',
        data,
        encrypted: false,
        cryptoKey: null,
        error: null,
        recoveryMode: false,
      });
    },

    mutate: (recipe) => {
      const data = get().data;
      if (!data) return;
      const draft = structuredClone(data);
      recipe(draft);
      set({ data: draft, error: null });
      void persistCurrent(draft);
    },

    restoreBackup: (data, encryption) => {
      applyLocale(data.settings.language, data.settings.locale);
      if (encryption) {
        salt = encryption.salt;
        set({
          data,
          encrypted: true,
          cryptoKey: encryption.key,
          error: null,
          recoveryMode: false,
        });
        void enqueueWrite(data, true, encryption.key, encryption.salt);
      } else {
        set({ data, error: null, recoveryMode: false });
        void persistCurrent(data);
      }
    },

    resetData: async () => {
      // Keep the last backup file intact: never overwrite it with an empty app.
      cancelScheduledAutoBackup();
      try {
        await disableAutoBackup();
      } catch (err) {
        console.error(tActive('store.no-se-pudo-desactivar-la-copia-automatica'), err);
      }
      const data = createResetData(get().data?.settings);
      applyLocale(data.settings.language, data.settings.locale);
      set({ data, error: null });
      await persistCurrent(data);
    },

    updateSettings: (patch) => {
      const data = get().data;
      if (!data) return;
      get().mutate((draft) => {
        draft.settings = { ...draft.settings, ...patch };
      });
      const settings = get().data?.settings;
      if (settings) applyLocale(settings.language, settings.locale);
    },

    flush: async () => {
      await persistCurrent();
      await writeChain;
      await flushAutoBackup();
    },

    writeAutoBackupNow: async () => {
      const data = get().data;
      if (!data) return false;
      try {
        const ok = await writeAutoBackup(data, {
          encrypted: get().encrypted,
          key: get().cryptoKey,
          salt,
          requestPermission: true,
        });
        if (ok) {
          toast.success(tActive('store.autoBackupUpdated'), tActive('store.autoBackupUpdatedDetail'));
        } else {
          toast.error(
            tActive('store.autoBackupFailed'),
            tActive('store.autoBackupPermission'),
          );
        }
        return ok;
      } catch (err) {
        toast.error(
          tActive('store.autoBackupFailed'),
          err instanceof Error ? err.message : tActive('store.unexpectedError'),
        );
        return false;
      }
    },

    upsertTransfer: (input) => {
      get().mutate((draft) => {
        const transferId = input.transferId ?? newId();
        if (input.transferId) {
          draft.transactions = draft.transactions.filter((t) => t.transferId !== transferId);
        }
        const now = new Date().toISOString();
        const outId = newId();
        const inId = newId();
        const fee = Math.max(0, input.fee ?? 0);
        const toAmount = input.toAmount ?? input.fromAmount;
        draft.transactions.push({
          id: outId,
          date: input.date,
          accountId: input.fromAccountId,
          kind: 'transfer',
          amount: input.fromAmount + fee,
          transferId,
          transferPeerId: inId,
          transferDirection: 'out',
          transferAmount: toAmount,
          fee,
          categoryId: null,
          payee: '',
          notes: input.notes ?? '',
          tags: [],
          createdAt: now,
          updatedAt: now,
        });
        draft.transactions.push({
          id: inId,
          date: input.date,
          accountId: input.toAccountId,
          kind: 'transfer',
          amount: toAmount,
          transferId,
          transferPeerId: outId,
          transferDirection: 'in',
          transferAmount: toAmount,
          fee: 0,
          categoryId: null,
          payee: '',
          notes: input.notes ?? '',
          tags: [],
          createdAt: now,
          updatedAt: now,
        });
      });
    },

    deleteTransfer: (transferId) => {
      get().mutate((draft) => {
        draft.transactions = draft.transactions.filter((t) => t.transferId !== transferId);
      });
    },

    deleteTransaction: (id) => {
      get().mutate((draft) => {
        const tx = draft.transactions.find((t) => t.id === id);
        if (!tx) return;
        if (tx.transferId) {
          draft.transactions = draft.transactions.filter((t) => t.transferId !== tx.transferId);
        } else {
          draft.transactions = draft.transactions.filter((t) => t.id !== id);
        }
      });
    },

    deleteAccount: (id) => {
      get().mutate((draft) => {
        const transferIds = new Set(
          draft.transactions
            .filter((t) => t.accountId === id && t.transferId)
            .map((t) => t.transferId as string),
        );
        draft.transactions = draft.transactions.filter(
          (t) =>
            t.accountId !== id && !(t.transferId && transferIds.has(t.transferId)),
        );
        draft.accounts = draft.accounts.filter((a) => a.id !== id);
        draft.recurring = draft.recurring.filter(
          (r) => r.accountId !== id && r.toAccountId !== id,
        );
        draft.goals = draft.goals.map((g) => (g.accountId === id ? { ...g, accountId: null } : g));
        draft.debts = draft.debts.map((x) => (x.accountId === id ? { ...x, accountId: null } : x));
      });
    },

    deleteCategory: (id) => {
      get().mutate((draft) => {
        const category = draft.categories.find((c) => c.id === id);
        const parentId = category?.parentId ?? null;
        draft.categories = draft.categories
          .filter((c) => c.id !== id)
          .map((c) => (c.parentId === id ? { ...c, parentId } : c));
        draft.transactions = draft.transactions.map((t) =>
          t.categoryId === id ? { ...t, categoryId: parentId } : t,
        );
        draft.recurring = draft.recurring.map((r) =>
          r.categoryId === id ? { ...r, categoryId: parentId } : r,
        );
        draft.budgets = draft.budgets.filter((b) => b.categoryId !== id);
      });
    },

    deleteTag: (id) => {
      get().mutate((draft) => {
        draft.tags = draft.tags.filter((t) => t.id !== id);
        draft.transactions = draft.transactions.map((t) =>
          t.tags.includes(id) ? { ...t, tags: t.tags.filter((x) => x !== id) } : t,
        );
        draft.recurring = draft.recurring.map((r) =>
          r.tags.includes(id) ? { ...r, tags: r.tags.filter((x) => x !== id) } : r,
        );
      });
    },

    deleteGoal: (id) => {
      get().mutate((draft) => {
        draft.goals = draft.goals.filter((g) => g.id !== id);
        draft.goalContributions = draft.goalContributions.filter((c) => c.goalId !== id);
      });
    },

    deleteDebt: (id) => {
      get().mutate((draft) => {
        draft.debts = draft.debts.filter((d) => d.id !== id);
        draft.debtPayments = draft.debtPayments.filter((p) => p.debtId !== id);
      });
    },

    postRecurring: (ruleId) => {
      let created = 0;
      get().mutate((draft) => {
        const rule = draft.recurring.find((r) => r.id === ruleId);
        if (!rule || !rule.active) return;
        const dates = dueDates(rule);
        if (dates.length === 0) return;
        for (const date of dates) addRecurringTransactions(draft, rule, date);
        rule.lastPostedDate = dates[dates.length - 1];
        rule.nextDate = advancePast(rule, todayISO());
        if (rule.endDate && rule.nextDate > rule.endDate) rule.active = false;
        created = dates.length;
      });
      return created;
    },

    runAutoPost: () => {
      const data = get().data;
      if (!data) return;
      if (!data.recurring.some((r) => r.active && r.autoPost && pendingRecurring(r))) return;
      let posted = 0;
      get().mutate((draft) => {
        for (const rule of draft.recurring) {
          if (!rule.active || !rule.autoPost) continue;
          const dates = dueDates(rule);
          if (dates.length === 0) continue;
          for (const date of dates) addRecurringTransactions(draft, rule, date);
          rule.lastPostedDate = dates[dates.length - 1];
          rule.nextDate = advancePast(rule, todayISO());
          if (rule.endDate && rule.nextDate > rule.endDate) rule.active = false;
          posted += dates.length;
        }
      });
      if (posted > 0) {
        toast.info(
          tActive('store.recurringPosted'),
          tActive('store.recurringPostedDetail', { count: posted }),
        );
      }
    },

    skipRecurring: (ruleId) => {
      get().mutate((draft) => {
        const rule = draft.recurring.find((r) => r.id === ruleId);
        if (!rule) return;
        rule.nextDate = advancePast(rule, todayISO());
        if (rule.endDate && rule.nextDate > rule.endDate) rule.active = false;
      });
    },
  };
});

export function makeTransaction(partial: Partial<Transaction>): Transaction {
  const now = new Date().toISOString();
  return {
    id: newId(),
    date: todayISO(),
    accountId: '',
    kind: 'expense',
    amount: 0,
    categoryId: null,
    payee: '',
    notes: '',
    tags: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}
