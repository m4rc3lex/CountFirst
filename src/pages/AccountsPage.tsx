import { useEffect, useMemo, useState } from 'react';
import { subDays } from 'date-fns';
import {
  ArrowLeftRight,
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { Account, AccountType } from '../types';
import { ACCOUNT_TYPES } from '../types';
import { useAppStore } from '../store/useAppStore';
import { newId } from '../lib/id';
import { parseAmount, toAmountInput, formatMoney, convertAmount } from '../lib/money';
import { accountBalance, accountBalanceAtDate, netWorth } from '../lib/finance';
import { CURRENCIES, currencyName } from '../lib/currencies';
import { tActive } from '../i18n';
import { isoDate, todayISO } from '../lib/dates';
import { AppIcon } from '../lib/icons';
import {
  Badge,
  Button,
  ColorPicker,
  ConfirmDialog,
  EmptyState,
  Field,
  IconPicker,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  Tooltip,
  cn,
} from '../components/ui';
import { TransferForm } from '../features/transactions/TransferForm';
import { toast } from '../store/useToast';

function accountTypeLabel(type: AccountType): string {
  const option = ACCOUNT_TYPES.find((item) => item.value === type);
  return option ? tActive(option.labelKey) : tActive('accountType.other');
}

export function AccountForm({
  open,
  onClose,
  account,
}: {
  open: boolean;
  onClose: () => void;
  account?: Account | null;
}) {
  const data = useAppStore((s) => s.data);
  const mutate = useAppStore((s) => s.mutate);
  const base = data?.settings.baseCurrency ?? 'EUR';

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [currency, setCurrency] = useState(base);
  const [initial, setInitial] = useState('0');
  const [color, setColor] = useState('#6366f1');
  const [icon, setIcon] = useState('landmark');
  const [notes, setNotes] = useState('');
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(account?.name ?? '');
    setType(account?.type ?? 'bank');
    setCurrency(account?.currency ?? base);
    setInitial(toAmountInput(account?.initialBalance ?? 0));
    setColor(account?.color ?? '#6366f1');
    setIcon(account?.icon ?? 'landmark');
    setNotes(account?.notes ?? '');
    setArchived(account?.archived ?? false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account?.id]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const initialValue = parseAmount(initial);
    if (!name.trim()) {
      setError('Ponle un nombre a la cuenta.');
      return;
    }
    if (initialValue === null) {
      setError('El saldo inicial no es válido.');
      return;
    }
    if (account) {
      mutate((draft) => {
        const index = draft.accounts.findIndex((a) => a.id === account.id);
        if (index >= 0) {
          draft.accounts[index] = {
            ...draft.accounts[index],
            name: name.trim(),
            type,
            currency,
            initialBalance: initialValue,
            color,
            icon,
            notes: notes.trim(),
            archived,
          };
        }
      });
      toast.success('Cuenta actualizada');
    } else {
      mutate((draft) => {
        draft.accounts.push({
          id: newId(),
          name: name.trim(),
          type,
          currency,
          initialBalance: initialValue,
          color,
          icon,
          notes: notes.trim(),
          archived: false,
          createdAt: new Date().toISOString(),
        });
      });
      toast.success('Cuenta creada');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account ? 'Editar cuenta' : 'Nueva cuenta'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="account-form">
            {account ? 'Guardar cambios' : 'Crear cuenta'}
          </Button>
        </>
      }
    >
      <form id="account-form" onSubmit={submit} className="space-y-4">
        <div className="rounded-2xl border border-ink-200/70 bg-ink-50/60 p-4 dark:border-white/[0.07] dark:bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              <AppIcon name={icon} className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900 dark:text-white">
                {name || 'Nombre de la cuenta'}
              </p>
              <p className="text-xs text-ink-500 dark:text-ink-400">{accountTypeLabel(type)}</p>
            </div>
            <Badge tone="brand">{currency}</Badge>
          </div>
        </div>

        <Field label="Nombre" required>
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Cuenta principal"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            <Select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
              {ACCOUNT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {tActive(option.labelKey)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Moneda">
            <Select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              disabled={Boolean(account) && account!.currency !== currency}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {currencyName(c.code)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Saldo inicial"
          hint={
            account
              ? 'Modificar el saldo inicial altera todos los saldos históricos de la cuenta.'
              : 'El saldo actual de la cuenta en este momento.'
          }
        >
          <Input inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Color">
            <ColorPicker value={color} onChange={setColor} />
          </Field>
          <Field label="Icono">
            <IconPicker value={icon} onChange={setIcon} />
          </Field>
        </div>

        <Field label="Notas">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opcional"
            rows={2}
          />
        </Field>

        {account && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink-200 p-3 dark:border-white/10">
            <input
              type="checkbox"
              checked={archived}
              onChange={(e) => setArchived(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
            />
            <span>
              <span className="block text-sm font-medium text-ink-800 dark:text-ink-100">
                Archivar cuenta
              </span>
              <span className="block text-xs text-ink-500">
                Se oculta de los formularios, pero mantiene su historial y su saldo.
              </span>
            </span>
          </label>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

function AccountCard({
  account,
  onEdit,
  onTransfer,
  onArchive,
  onDelete,
}: {
  account: Account;
  onEdit: () => void;
  onTransfer: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const data = useAppStore((s) => s.data)!;
  const base = data.settings.baseCurrency;
  const txs = data.transactions;
  const rates = data.exchangeRates;
  const balance = accountBalance(account, txs);
  const prev = accountBalanceAtDate(account, txs, isoDate(subDays(new Date(), 30)));
  const delta = balance - prev;
  const baseBalance = convertAmount(balance, account.currency, base, rates, base, todayISO());

  return (
    <div
      className={cn(
        'card card-hover relative overflow-hidden p-5',
        account.archived && 'opacity-70',
      )}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full opacity-[0.12] blur-2xl"
        style={{ backgroundColor: account.color }}
      />
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: account.color }}
          >
            <AppIcon name={account.icon} className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-900 dark:text-white">{account.name}</p>
            <p className="text-[11px] text-ink-500 dark:text-ink-400">
              {accountTypeLabel(account.type)}
              {account.archived ? ' · Archivada' : ''}
            </p>
          </div>
        </div>
        <Badge tone="neutral">{account.currency}</Badge>
      </div>

      <div className="mt-4">
        <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">
          {formatMoney(balance, account.currency)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
          {account.currency !== base && (
            <span className="text-ink-500 dark:text-ink-400">
              ≈ {formatMoney(baseBalance, base)}
            </span>
          )}
          <span
            className={cn(
              'font-semibold',
              delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : delta < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-ink-400',
            )}
          >
            {delta === 0 ? 'Sin cambios' : `${delta > 0 ? '+' : ''}${formatMoney(delta, account.currency)}`}{' '}
            <span className="font-normal text-ink-400">30 días</span>
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-1 border-t border-ink-100 pt-3 dark:border-white/[0.05]">
        <Tooltip label="Transferir desde esta cuenta" align="end">
          <button
            type="button"
            onClick={onTransfer}
            className="rounded-lg p-2 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
            aria-label="Transferir"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip label="Editar" align="end">
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg p-2 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
            aria-label="Editar"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip label={account.archived ? 'Desarchivar' : 'Archivar'} align="end">
          <button
            type="button"
            onClick={onArchive}
            className="rounded-lg p-2 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
            aria-label="Archivar"
          >
            {account.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
          </button>
        </Tooltip>
        <Tooltip label="Eliminar" align="end">
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg p-2 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:text-ink-400 dark:hover:text-rose-300"
            aria-label="Eliminar"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

export function AccountsPage() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [transferFrom, setTransferFrom] = useState<string | undefined>(undefined);
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const base = data.settings.baseCurrency;
  const active = data.accounts.filter((a) => !a.archived);
  const archived = data.accounts.filter((a) => a.archived);
  const total = useMemo(
    () => netWorth(data.accounts, data.transactions, data.exchangeRates, base),
    [data.accounts, data.transactions, data.exchangeRates, base],
  );
  const txCount = useMemo(() => {
    if (!deleting) return 0;
    return data.transactions.filter((t) => t.accountId === deleting.id).length;
  }, [deleting, data.transactions]);

  const openTransfer = (accountId?: string) => {
    setTransferFrom(accountId);
    setTransferOpen(true);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Cuentas"
        subtitle="Todo tu dinero en un mismo lugar, con soporte multimoneda."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => openTransfer()}
              icon={<ArrowLeftRight className="h-4 w-4" />}
              disabled={data.accounts.length < 2}
            >
              Transferir
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
            >
              Nueva cuenta
            </Button>
          </>
        }
      />

      <div className="card mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            Patrimonio neto
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-ink-900 dark:text-white">
            {formatMoney(total, base)}
          </p>
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            {data.accounts.length} cuenta{data.accounts.length === 1 ? '' : 's'} · convertidas a {base}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-ink-50 px-4 py-3 text-xs text-ink-500 dark:bg-white/[0.03] dark:text-ink-400">
          <Wallet className="h-4 w-4 text-brand-500" />
          Los saldos se calculan en tiempo real a partir de tus movimientos.
        </div>
      </div>

      {active.length === 0 && archived.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="wallet"
            title="Aún no tienes cuentas"
            description="Crea tu primera cuenta para empezar a registrar ingresos, gastos y transferencias."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                Crear mi primera cuenta
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                onEdit={() => {
                  setEditing(account);
                  setFormOpen(true);
                }}
                onTransfer={() => openTransfer(account.id)}
                onArchive={() =>
                  mutate((draft) => {
                    const target = draft.accounts.find((a) => a.id === account.id);
                    if (target) target.archived = true;
                  })
                }
                onDelete={() => setDeleting(account)}
              />
            ))}
          </div>

          {archived.length > 0 && (
            <div className="mt-8">
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-500 transition hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
              >
                Cuentas archivadas ({archived.length}) {showArchived ? '▾' : '▸'}
              </button>
              {showArchived && (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {archived.map((account) => (
                    <AccountCard
                      key={account.id}
                      account={account}
                      onEdit={() => {
                        setEditing(account);
                        setFormOpen(true);
                      }}
                      onTransfer={() => openTransfer(account.id)}
                      onArchive={() =>
                        mutate((draft) => {
                          const target = draft.accounts.find((a) => a.id === account.id);
                          if (target) target.archived = false;
                        })
                      }
                      onDelete={() => setDeleting(account)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <AccountForm open={formOpen} onClose={() => setFormOpen(false)} account={editing} />
      <TransferForm
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        defaultFromAccountId={transferFrom}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteAccount(deleting.id);
          toast.success('Cuenta eliminada');
          setDeleting(null);
        }}
        title={`Eliminar ${deleting?.name ?? 'cuenta'}`}
        confirmLabel="Eliminar cuenta"
        message={
          <>
            <p>
              Se eliminará la cuenta <strong>{deleting?.name}</strong> y{' '}
              <strong>{txCount} movimiento{txCount === 1 ? '' : 's'}</strong> asociados.
            </p>
            <p className="mt-2 text-xs text-ink-500">
              También se eliminarán las transferencias vinculadas. Si solo quieres ocultarla,
              archívala en su lugar. Esta acción no se puede deshacer.
            </p>
          </>
        }
      />
    </div>
  );
}
