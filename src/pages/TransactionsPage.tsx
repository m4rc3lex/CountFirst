import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  List,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import type { Category, Tag, Transaction } from '../types';
import { useAppStore } from '../store/useAppStore';
import {
  accountBalance,
  accountsById,
  categoryDescendants,
  categoryPath,
  totalsForRange,
} from '../lib/finance';
import { convertAmount, formatMoney } from '../lib/money';
import {
  currentMonthKey,
  formatDate,
  formatDateShort,
  formatWeekdayDate,
  weekdayInitials,
  calendarWeeks,
  monthEndISO,
  monthKeyFromISO,
  monthLabel,
  monthStartISO,
  shiftMonthKey,
  todayISO,
} from '../lib/dates';
import { AppIcon } from '../lib/icons';
import {
  Amount,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  Tooltip,
  cn,
} from '../components/ui';
import { TransactionForm } from '../features/transactions/TransactionForm';
import { TransferForm } from '../features/transactions/TransferForm';
import { toast } from '../store/useToast';
import { t } from '../i18n';


const KIND_LABELS: Record<string, string> = {
  all: 'tx.filterAll',
  income: 'common.income',
  expense: 'common.expense',
  transfer: 'common.transfers',
};

function useLookups(data: NonNullable<ReturnType<typeof useAppStore.getState>['data']>) {
  return useMemo(() => {
    const accounts = accountsById(data.accounts);
    const categories = new Map(data.categories.map((c) => [c.id, c]));
    const tags = new Map(data.tags.map((t) => [t.id, t]));
    return { accounts, categories, tags };
  }, [data.accounts, data.categories, data.tags]);
}

function TransferInfo({
  tx,
  transactions,
  accounts,
}: {
  tx: Transaction;
  transactions: Transaction[];
  accounts: Map<string, { name: string }>;
}) {
  const peer = transactions.find((t) => t.id === tx.transferPeerId);
  if (!peer) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
      <ArrowLeftRight className="h-3 w-3" />
      {accounts.get(peer.accountId)?.name ?? t('common.account')}
    </span>
  );
}

export function TransactionsPage() {
  const data = useAppStore((s) => s.data)!;
  const deleteTransaction = useAppStore((s) => s.deleteTransaction);
  const [params, setParams] = useSearchParams();
  const { accounts, categories, tags } = useLookups(data);

  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [month, setMonth] = useState<string | null>(currentMonthKey());
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [visible, setVisible] = useState(60);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const editId = params.get('edit');
  const editing = editId ? data.transactions.find((t) => t.id === editId) ?? null : null;
  const newOpen = params.get('new') === '1';
  const transferOpenParam = params.get('transfer') === '1';
  const incomeDefault = params.get('kind') === 'income';

  const clearParams = () => setParams({}, { replace: true });

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    const categoryIds =
      categoryFilter === 'all' ? null : new Set(categoryDescendants(data.categories, categoryFilter));
    return data.transactions
      .filter((tx) => {
        if (kind !== 'all' && tx.kind !== kind) return false;
        if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;
        if (categoryIds && (!tx.categoryId || !categoryIds.has(tx.categoryId))) return false;
        if (tagFilter !== 'all' && !tx.tags.includes(tagFilter)) return false;
        if (month && monthKeyFromISO(tx.date) !== month) return false;
        if (text) {
          const account = accounts.get(tx.accountId);
          const category = tx.categoryId ? categories.get(tx.categoryId) : null;
          const haystack = [
            tx.payee,
            tx.notes,
            account?.name ?? '',
            category?.name ?? '',
            ...tx.tags.map((id) => tags.get(id)?.name ?? ''),
            String(tx.amount),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(text)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [
    data.transactions,
    data.categories,
    search,
    kind,
    accountFilter,
    categoryFilter,
    tagFilter,
    month,
    accounts,
    categories,
    tags,
  ]);

  const totals = useMemo(() => {
    if (!month) {
      let income = 0;
      let expense = 0;
      for (const tx of filtered) {
        if (tx.kind === 'transfer') continue;
        const account = accounts.get(tx.accountId);
        if (!account) continue;
        const value = convertAmount(tx.amount, account.currency, data.settings.baseCurrency, data.exchangeRates, data.settings.baseCurrency, tx.date);
        if (tx.kind === 'income') income += value;
        else expense += value;
      }
      return { income, expense, net: income - expense };
    }
    return totalsForRange(
      filtered,
      data.accounts,
      data.exchangeRates,
      data.settings.baseCurrency,
      monthStartISO(month),
      monthEndISO(month),
    );
  }, [filtered, month, accounts, data.settings.baseCurrency, data.exchangeRates, data.accounts]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      if (!map.has(tx.date)) map.set(tx.date, []);
      map.get(tx.date)!.push(tx);
    }
    return [...map.entries()];
  }, [filtered]);

  const visibleGroups = useMemo(() => {
    let count = 0;
    const result: [string, Transaction[]][] = [];
    for (const group of grouped) {
      if (count >= visible) break;
      result.push(group);
      count += group[1].length;
    }
    return result;
  }, [grouped, visible]);

  useEffect(() => {
    setVisible(60);
  }, [search, kind, accountFilter, categoryFilter, tagFilter, month, view]);

  const hasFilters =
    search !== '' ||
    kind !== 'all' ||
    accountFilter !== 'all' ||
    categoryFilter !== 'all' ||
    tagFilter !== 'all' ||
    month !== currentMonthKey();

  const openEdit = (tx: Transaction) => setParams({ edit: tx.id }, { replace: true });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.transactions')}
        subtitle={
          month
            ? `${monthLabel(month)} · ${filtered.length === 1 ? t('tx.countOne', { count: filtered.length }) : t('tx.countOther', { count: filtered.length })}`
            : filtered.length === 1
              ? t('tx.countTotalOne', { count: filtered.length })
              : t('tx.countTotalOther', { count: filtered.length })
        }
        actions={
          <>
            <div className="hidden sm:block">
              <Segmented
                value={view}
                onChange={setView}
                options={[
                  { value: 'list', label: t('tx.lista'), icon: <List className="h-3.5 w-3.5" /> },
                  { value: 'calendar', label: t('tx.calendario'), icon: <CalendarDays className="h-3.5 w-3.5" /> },
                ]}
                size="sm"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setParams({ transfer: '1' }, { replace: true })}
              icon={<ArrowLeftRight className="h-4 w-4" />}
            >
              {t('tx.transferir')}
            </Button>
            <Button onClick={() => setParams({ new: '1' }, { replace: true })} icon={<Plus className="h-4 w-4" />}>
              {t('common.new')}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SummaryTile label={t('common.income')} value={totals.income} currency={data.settings.baseCurrency} tone="income" />
        <SummaryTile label={t('common.expense')} value={totals.expense} currency={data.settings.baseCurrency} tone="expense" />
        <SummaryTile label={t('tx.balance')} value={totals.net} currency={data.settings.baseCurrency} tone={totals.net >= 0 ? 'income' : 'expense'} />
      </div>

      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t('tx.buscar-por-comercio-nota-categoria')}
            className="flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="w-auto min-w-[130px]">
              {Object.entries(KIND_LABELS).map(([value, labelKey]) => (
                <option key={value} value={value}>
                  {t(labelKey)}
                </option>
              ))}
            </Select>
            <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="w-auto min-w-[150px]">
              <option value="all">{t('tx.todas-las-cuentas')}</option>
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
            <Button
              variant={showFilters ? 'secondary' : 'outline'}
              size="md"
              onClick={() => setShowFilters((v) => !v)}
              icon={<Filter className="h-4 w-4" />}
            >
              {t('tx.filtros')}
            </Button>
            <div className="hidden items-center gap-1 sm:flex">
              <Button variant="ghost" size="icon" onClick={() => month && setMonth(shiftMonthKey(month, -1))} aria-label={t('tx.mes-anterior')} disabled={!month}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <button
                type="button"
                onClick={() => setMonth(month ? null : currentMonthKey())}
                className="min-w-[110px] rounded-lg px-2 py-1.5 text-center text-xs font-semibold text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/[0.06]"
                title={month ? t('tx.ver-todo-el-historial') : t('tx.backToCurrentMonth')}
              >
                {month ? monthLabel(month, 'MMM yyyy') : t('common.all')}
              </button>
              <Button variant="ghost" size="icon" onClick={() => month && setMonth(shiftMonthKey(month, 1))} aria-label={t('tx.mes-siguiente')} disabled={!month}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="mt-3 grid gap-3 border-t border-ink-100 pt-3 dark:border-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('common.category')}>
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">{t('tx.todas')}</option>
                {(['expense', 'income'] as const).map((groupKind) => (
                  <optgroup key={groupKind} label={groupKind === 'expense' ? t('common.expense') : t('common.income')}>
                    {data.categories
                      .filter((c) => c.kind === groupKind)
                      .sort((a, b) => a.order - b.order)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field label={t('tx.etiqueta')}>
              <Select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                <option value="all">{t('tx.todas')}</option>
                {data.tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('common.month')}>
              <Select
                value={month ?? 'all'}
                onChange={(e) => setMonth(e.target.value === 'all' ? null : e.target.value)}
              >
                <option value="all">{t('tx.todo-el-historial')}</option>
                {recentMonthOptions(data.transactions).map((key) => (
                  <option key={key} value={key}>
                    {monthLabel(key, 'MMMM yyyy')}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button
                variant="ghost"
                onClick={() => {
                  setSearch('');
                  setKind('all');
                  setAccountFilter('all');
                  setCategoryFilter('all');
                  setTagFilter('all');
                  setMonth(currentMonthKey());
                }}
                icon={<X className="h-4 w-4" />}
                disabled={!hasFilters}
              >
                {t('tx.limpiar-filtros')}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <div className="mb-3 flex items-center justify-between sm:hidden">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: t('tx.lista') },
            { value: 'calendar', label: t('tx.calendario') },
          ]}
          size="sm"
        />
        <button
          type="button"
          onClick={() => setMonth(month ? null : currentMonthKey())}
          className="text-xs font-semibold text-brand-600 dark:text-brand-300"
        >
          {month ? t('common.viewAll') : t('tx.viewCurrentMonth')}
        </button>
      </div>

      {view === 'calendar' ? (
        <CalendarView
          month={month ?? currentMonthKey()}
          transactions={filtered}
          onMonthChange={(key) => setMonth(key)}
          onEdit={openEdit}
        />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon="receipt"
            title={t('tx.no-hay-movimientos')}
            description={
              hasFilters
                ? t('tx.prueba-a-cambiar-los-filtros-o-el-periodo-selecc')
                : t('tx.registra-tu-primer-ingreso-o-gasto-para-empezar')
            }
            action={
              hasFilters ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setKind('all');
                    setAccountFilter('all');
                    setCategoryFilter('all');
                    setTagFilter('all');
                    setMonth(null);
                  }}
                  icon={<X className="h-4 w-4" />}
                >
                  {t('tx.limpiar-filtros')}
                </Button>
              ) : (
                <Button onClick={() => setParams({ new: '1' }, { replace: true })} icon={<Plus className="h-4 w-4" />}>
                  {t('shell.nuevo-movimiento')}
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {visibleGroups.map(([date, list]) => {
            const dayNet = list.reduce((sum, tx) => {
              if (tx.kind === 'transfer') return sum;
              const account = accounts.get(tx.accountId);
              if (!account) return sum;
              const value = convertAmount(
                tx.amount,
                account.currency,
                data.settings.baseCurrency,
                data.exchangeRates,
                data.settings.baseCurrency,
                tx.date,
              );
              return sum + (tx.kind === 'income' ? value : -value);
            }, 0);
            return (
              <div key={date}>
                <div className="sticky top-14 z-10 flex items-center justify-between border-b border-ink-100 bg-white/95 px-4 py-2 backdrop-blur dark:border-white/[0.05] dark:bg-[#0d1222]/95 lg:top-0">
                  <p className="text-xs font-semibold text-ink-600 dark:text-ink-300">
                    {isToday(new Date(date))
                      ? t('common.today')
                      : isYesterday(new Date(date))
                        ? t('common.yesterday')
                        : formatWeekdayDate(date)}
                  </p>
                  <span className={cn('text-[11px] font-semibold', dayNet >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500')}>
                    {formatMoney(dayNet, data.settings.baseCurrency, { signed: true })}
                  </span>
                </div>
                {list.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    transactions={data.transactions}
                    accounts={accounts}
                    categories={categories}
                    tags={tags}
                    onEdit={() => openEdit(tx)}
                    onDelete={() => setDeleting(tx)}
                  />
                ))}
              </div>
            );
          })}
          {visible < filtered.length && (
            <div className="flex justify-center p-4">
              <Button variant="outline" onClick={() => setVisible((v) => v + 60)}>
                {t('tx.cargar-mas')}{filtered.length - visible} {t('tx.restantes')}
              </Button>
            </div>
          )}
        </Card>
      )}

      <TransactionForm
        open={newOpen || (Boolean(editing) && editing?.kind !== 'transfer')}
        onClose={clearParams}
        transaction={editing && editing.kind !== 'transfer' ? editing : null}
        defaultKind={incomeDefault ? 'income' : 'expense'}
      />
      <TransferForm
        open={transferOpenParam || (Boolean(editing) && editing?.kind === 'transfer')}
        onClose={clearParams}
        transferId={editing?.kind === 'transfer' ? editing.transferId ?? null : null}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteTransaction(deleting.id);
          toast.success(
            deleting.kind === 'transfer' ? t('tx.transferDeleted') : t('tx.movimiento-eliminado'),
          );
          setDeleting(null);
        }}
        title={deleting?.kind === 'transfer' ? t('tx.eliminar-transferencia') : t('tx.eliminar-movimiento')}
        message={
          deleting?.kind === 'transfer' ? (
            <p>{t('tx.se-eliminaran-los-dos-apuntes-de-la-transferenci')}</p>
          ) : (
            <p>
              {t('tx.se-eliminara')} <strong>{deleting?.payee || t('tx.este-movimiento')}</strong> por{' '}
              <strong>
                {deleting
                  ? formatMoney(
                      deleting.amount,
                      accounts.get(deleting.accountId)?.currency ?? data.settings.baseCurrency,
                    )
                  : ''}
              </strong>
              {t('tx.esta-accion-no-se-puede-deshacer')}
            </p>
          )
        }
      />
    </div>
  );
}

function SummaryTile({
  label,
  value,
  currency,
  tone,
}: {
  label: string;
  value: number;
  currency: string;
  tone: 'income' | 'expense';
}) {
  return (
    <Card className="flex items-center justify-between p-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
          {label}
        </p>
        <p
          className={cn(
            'mt-1 text-xl font-bold tracking-tight',
            tone === 'income'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400',
          )}
        >
          {formatMoney(value, currency)}
        </p>
      </div>
      <div
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-xl',
          tone === 'income'
            ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
            : 'bg-rose-100 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
        )}
      >
        {tone === 'income' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
      </div>
    </Card>
  );
}

function TransactionRow({
  tx,
  transactions,
  accounts,
  categories,
  tags,
  onEdit,
  onDelete,
}: {
  tx: Transaction;
  transactions: Transaction[];
  accounts: Map<string, { name: string; currency: string; color: string; icon: string }>;
  categories: Map<string, Category>;
  tags: Map<string, Tag>;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const account = accounts.get(tx.accountId);
  const category = tx.categoryId ? categories.get(tx.categoryId) : null;
  const isTransfer = tx.kind === 'transfer';
  const outgoing = isTransfer ? tx.transferDirection === 'out' : tx.kind === 'expense';
  const color = isTransfer ? '#6366f1' : category?.color ?? (tx.kind === 'income' ? '#10b981' : '#94a3b8');
  const icon = isTransfer ? 'arrow-left-right' : category?.icon ?? 'shapes';

  return (
    <div className="group flex items-center gap-3 border-b border-ink-100 px-4 py-3 transition-colors last:border-0 hover:bg-ink-50/70 dark:border-white/[0.04] dark:hover:bg-white/[0.025]">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}18`, color }}
      >
        {isTransfer ? <ArrowLeftRight className="h-4 w-4" /> : <AppIcon name={icon} className="h-4 w-4" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-900 dark:text-ink-100">
          {isTransfer
            ? tx.transferDirection === 'out'
              ? t('tx.transferOut')
              : t('tx.transferIn')
            : tx.payee || category?.name || t('dash.sin-concepto')}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-500 dark:text-ink-400">
          <span>{account?.name ?? t('common.account')}</span>
          {!isTransfer && category && (
            <>
              <span className="text-ink-300 dark:text-ink-600">·</span>
              <span>{categoryPath([...categories.values()], category.id)}</span>
            </>
          )}
          {isTransfer && <TransferInfo tx={tx} transactions={transactions} accounts={accounts} />}
          {tx.tags.map((id) => {
            const tag = tags.get(id);
            if (!tag) return null;
            return (
              <span
                key={id}
                className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                style={{ backgroundColor: `${tag.color}18`, color: tag.color }}
              >
                {tag.name}
              </span>
            );
          })}
          {tx.notes && (
            <>
              <span className="text-ink-300 dark:text-ink-600">·</span>
              <span className="max-w-[220px] truncate">{tx.notes}</span>
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <Amount
          value={outgoing ? -tx.amount : tx.amount}
          currency={account?.currency ?? 'EUR'}
          colored
          className="text-sm font-semibold"
        />
        <p className="mt-0.5 text-[10px] text-ink-400 sm:hidden">{formatDateShort(tx.date)}</p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          className="rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t('common.edit')}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg p-1.5 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
          aria-label={t('common.delete')}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function recentMonthOptions(transactions: Transaction[]): string[] {
  const keys = new Set<string>([currentMonthKey()]);
  for (const tx of transactions) keys.add(monthKeyFromISO(tx.date));
  return [...keys].sort((a, b) => b.localeCompare(a));
}

function CalendarView({
  month,
  transactions,
  onMonthChange,
  onEdit,
}: {
  month: string;
  transactions: Transaction[];
  onMonthChange: (key: string) => void;
  onEdit: (tx: Transaction) => void;
}) {
  const data = useAppStore((s) => s.data)!;
  const accounts = accountsById(data.accounts);
  const weeks = useMemo(
    () => calendarWeeks(month, data.settings.weekStartsOn),
    [month, data.settings.weekStartsOn],
  );
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const today = todayISO();

  const byDay = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      if (!map.has(tx.date)) map.set(tx.date, []);
      map.get(tx.date)!.push(tx);
    }
    return map;
  }, [transactions]);

  const dayNet = (date: string) =>
    (byDay.get(date) ?? []).reduce((sum, tx) => {
      if (tx.kind === 'transfer') return sum;
      const account = accounts.get(tx.accountId);
      if (!account) return sum;
      const value = convertAmount(
        tx.amount,
        account.currency,
        data.settings.baseCurrency,
        data.exchangeRates,
        data.settings.baseCurrency,
        tx.date,
      );
      return sum + (tx.kind === 'income' ? value : -value);
    }, 0);

  const weekdayLabels = weekdayInitials(data.settings.weekStartsOn);

  const selected = selectedDay ? byDay.get(selectedDay) ?? [] : [];

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3 dark:border-white/[0.06]">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => onMonthChange(shiftMonthKey(month, -1))} aria-label={t('tx.mes-anterior')}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="min-w-[150px] text-center text-sm font-semibold text-ink-900 dark:text-white">
              {monthLabel(month)}
            </h3>
            <Button variant="ghost" size="icon" onClick={() => onMonthChange(shiftMonthKey(month, 1))} aria-label={t('tx.mes-siguiente')}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onMonthChange(currentMonthKey())}>
            {t('common.today')}
          </Button>
        </div>

        <div className="grid grid-cols-7 border-b border-ink-100 bg-ink-50/60 dark:border-white/[0.06] dark:bg-white/[0.02]">
          {weekdayLabels.map((day) => (
            <div key={day} className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-ink-400">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {weeks.flat().map((date) => {
            const inMonth = date.slice(0, 7) === month;
            const list = byDay.get(date) ?? [];
            const net = dayNet(date);
            const hasTx = list.length > 0;
            return (
              <button
                key={date}
                type="button"
                onClick={() => (hasTx ? setSelectedDay(date) : undefined)}
                className={cn(
                  'relative min-h-[72px] border-b border-r border-ink-100 p-1.5 text-left transition last:border-r-0 dark:border-white/[0.04] sm:min-h-[92px] sm:p-2',
                  !inMonth && 'bg-ink-50/40 dark:bg-black/10',
                  hasTx && 'hover:bg-brand-50/60 dark:hover:bg-brand-500/[0.06]',
                )}
              >
                <span
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold',
                    date === today
                      ? 'bg-brand-600 text-white'
                      : inMonth
                        ? 'text-ink-600 dark:text-ink-300'
                        : 'text-ink-300 dark:text-ink-600',
                  )}
                >
                  {Number(date.slice(-2))}
                </span>
                {hasTx && (
                  <div className="mt-1 space-y-0.5">
                    <p
                      className={cn(
                        'truncate text-[10px] font-semibold sm:text-[11px]',
                        net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500',
                      )}
                    >
                      {formatMoney(net, data.settings.baseCurrency, { compact: true })}
                    </p>
                    <p className="hidden text-[10px] text-ink-400 sm:block">
                      {list.length} {t('tx.mov')}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      <Modal
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? formatWeekdayDate(selectedDay) : ''}
        description={
          selectedDay
            ? `${selected.length === 1 ? t('tx.countOne', { count: selected.length }) : t('tx.countOther', { count: selected.length })} · ${formatMoney(dayNet(selectedDay), data.settings.baseCurrency, { signed: true })}`
            : ''
        }
        size="md"
      >
        <div className="space-y-2">
          {selected.map((tx) => {
            const account = accounts.get(tx.accountId);
            const category = tx.categoryId
              ? data.categories.find((c) => c.id === tx.categoryId)
              : null;
            const outgoing = tx.kind === 'transfer' ? tx.transferDirection === 'out' : tx.kind === 'expense';
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => {
                  setSelectedDay(null);
                  onEdit(tx);
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-ink-100 p-3 text-left transition hover:bg-ink-50 dark:border-white/[0.06] dark:hover:bg-white/[0.03]"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: `${category?.color ?? '#6366f1'}18`,
                    color: category?.color ?? '#6366f1',
                  }}
                >
                  {tx.kind === 'transfer' ? (
                    <ArrowLeftRight className="h-4 w-4" />
                  ) : (
                    <AppIcon name={category?.icon ?? 'shapes'} className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-900 dark:text-ink-100">
                    {tx.kind === 'transfer'
                      ? tx.transferDirection === 'out'
                        ? t('tx.transferOut')
                        : t('tx.transferIn')
                      : tx.payee || category?.name || t('dash.sin-concepto')}
                  </p>
                  <p className="text-[11px] text-ink-500 dark:text-ink-400">{account?.name}</p>
                </div>
                <Amount
                  value={outgoing ? -tx.amount : tx.amount}
                  currency={account?.currency ?? 'EUR'}
                  colored
                  className="text-sm font-semibold"
                />
              </button>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
