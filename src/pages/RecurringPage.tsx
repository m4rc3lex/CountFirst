import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  CalendarClock,
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { Frequency, RecurringRule } from '../types';
import { useAppStore } from '../store/useAppStore';
import { newId } from '../lib/id';
import { parseAmount, toAmountInput, formatMoney, convertAmount } from '../lib/money';
import { buildCategoryOptions } from '../lib/categoryTree';
import { formatDate, formatDateMedium, todayISO } from '../lib/dates';
import { FREQUENCY_OPTIONS, frequencyLabel, pendingRecurring } from '../lib/recurring';
import { tActive } from '../i18n';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  Toggle,
  cn,
} from '../components/ui';
import { toast } from '../store/useToast';
import { t } from '../i18n';


const MONTHLY_FACTOR: Record<Frequency, number> = {
  daily: 30,
  weekly: 4.33,
  biweekly: 2.17,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
};

function RecurringForm({
  open,
  onClose,
  rule,
}: {
  open: boolean;
  onClose: () => void;
  rule?: RecurringRule | null;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const accounts = data.accounts.filter((a) => !a.archived);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [payee, setPayee] = useState('');
  const [notes, setNotes] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [interval, setInterval] = useState('1');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState('');
  const [autoPost, setAutoPost] = useState(true);
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(rule?.name ?? '');
    setKind(rule?.kind ?? 'expense');
    setAmount(rule ? toAmountInput(rule.amount) : '');
    setAccountId(rule?.accountId ?? accounts[0]?.id ?? '');
    setToAccountId(rule?.toAccountId ?? accounts.find((a) => a.id !== accounts[0]?.id)?.id ?? '');
    setToAmount(rule?.toAmount ? toAmountInput(rule.toAmount) : '');
    setCategoryId(rule?.categoryId ?? '');
    setPayee(rule?.payee ?? '');
    setNotes(rule?.notes ?? '');
    setFrequency(rule?.frequency ?? 'monthly');
    setInterval(String(rule?.interval ?? 1));
    setStartDate(rule?.startDate ?? todayISO());
    setEndDate(rule?.endDate ?? '');
    setAutoPost(rule?.autoPost ?? true);
    setActive(rule?.active ?? true);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rule?.id]);

  const fromAccount = accounts.find((a) => a.id === accountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const sameCurrency = fromAccount?.currency === toAccount?.currency;
  const categoryOptions = useMemo(
    () => (kind === 'transfer' ? [] : buildCategoryOptions(data.categories, kind)),
    [data.categories, kind],
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim()) {
      setError(t('recurringPage.ponle-un-nombre-a-la-recurrencia'));
      return;
    }
    if (!accountId) {
      setError(t('recurringPage.selecciona-una-cuenta'));
      return;
    }
    if (value === null || value <= 0) {
      setError(t('recurringPage.el-importe-debe-ser-mayor-que-cero'));
      return;
    }
    if (kind === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError(t('recurringPage.selecciona-una-cuenta-de-destino-distinta'));
      return;
    }
    if (endDate && endDate < startDate) {
      setError(t('recurringPage.la-fecha-de-fin-no-puede-ser-anterior-al-inicio'));
      return;
    }
    const destValue = kind === 'transfer' ? parseAmount(toAmount) || value : undefined;
    const parsedInterval = Math.max(1, Math.floor(Number(interval) || 1));
    if (rule) {
      mutate((draft) => {
        const index = draft.recurring.findIndex((r) => r.id === rule.id);
        if (index >= 0) {
          draft.recurring[index] = {
            ...draft.recurring[index],
            name: name.trim(),
            kind,
            amount: value,
            accountId,
            toAccountId: kind === 'transfer' ? toAccountId : null,
            toAmount: destValue,
            categoryId: kind === 'transfer' ? null : categoryId || null,
            payee: payee.trim() || name.trim(),
            notes: notes.trim(),
            frequency,
            interval: parsedInterval,
            startDate,
            endDate: endDate || null,
            autoPost,
            active,
          };
        }
      });
      toast.success(t('recurringPage.recurrencia-actualizada'));
    } else {
      mutate((draft) => {
        draft.recurring.push({
          id: newId(),
          name: name.trim(),
          kind,
          amount: value,
          accountId,
          toAccountId: kind === 'transfer' ? toAccountId : null,
          toAmount: destValue,
          categoryId: kind === 'transfer' ? null : categoryId || null,
          payee: payee.trim() || name.trim(),
          notes: notes.trim(),
          tags: [],
          frequency,
          interval: parsedInterval,
          startDate,
          endDate: endDate || null,
          nextDate: startDate,
          lastPostedDate: null,
          autoPost,
          active,
          createdAt: new Date().toISOString(),
        });
      });
      toast.success(t('recurringPage.recurrencia-creada'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={rule ? t('recurringPage.editar-recurrencia') : t('recurringPage.nueva-recurrencia')}
      description={t('recurringPage.nominas-alquileres-suscripciones-y-transferencia')}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="recurring-form">
            {rule ? t('categories.guardar-cambios') : 'Crear recurrencia'}
          </Button>
        </>
      }
    >
      <form id="recurring-form" onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: 'expense', label: t('recurringPage.gasto') },
              { value: 'income', label: t('recurringPage.ingreso') },
              { value: 'transfer', label: t('common.transfer') },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setKind(option.value);
                if (option.value === 'transfer') setCategoryId('');
              }}
              className={cn(
                'rounded-xl border px-3 py-2 text-xs font-semibold transition',
                kind === option.value
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/60 dark:bg-brand-500/10 dark:text-brand-200'
                  : 'border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-white/10 dark:text-ink-300 dark:hover:bg-white/5',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.name')} required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('recurringPage.ej-alquiler')}
            />
          </Field>
          <Field label={t('common.amount')} required>
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (kind === 'transfer' && sameCurrency) setToAmount(e.target.value);
              }}
              placeholder="0,00"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={kind === 'transfer' ? t('transfer.cuenta-origen') : t('common.account')} required>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </Select>
          </Field>
          {kind === 'transfer' ? (
            <Field label={t('recurringPage.cuenta-destino')} required>
              <Select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
              </Select>
            </Field>
          ) : (
            <Field label={t('common.category')}>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">{t('recurringPage.sin-categoria')}</option>
                {categoryOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {'· '.repeat(option.depth)}
                    {option.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        {kind === 'transfer' && !sameCurrency && (
          <Field
            label={`${t('transfer.receivedAmount')}${toAccount ? ` (${toAccount.currency})` : ''}`}
            hint={t('recurringPage.conversion-que-se-aplicara-en-cada-movimiento')}
          >
            <Input
              inputMode="decimal"
              value={toAmount}
              onChange={(e) => setToAmount(e.target.value)}
              placeholder="0,00"
            />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('recurringPage.frecuencia')}>
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {FREQUENCY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {tActive(option.labelKey)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('recurringPage.cada')}>
            <Input
              type="number"
              min={1}
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            />
          </Field>
          <Field label={t('recurringPage.fecha-de-inicio')}>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('recurringPage.fecha-de-fin')} hint={t('recurringPage.opcional-sin-fecha-se-repite-indefinidamente')}>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
          <Field label={t('recurringPage.beneficiario-descripcion')}>
            <Input
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder={t('recurringPage.ej-inmobiliaria')}
            />
          </Field>
        </div>

        <Field label={t('common.notes')}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>

        <div className="flex flex-col gap-3 rounded-xl border border-ink-200 p-3.5 dark:border-white/10 sm:flex-row sm:gap-8">
          <Toggle checked={autoPost} onChange={setAutoPost} label={t('recurringPage.registrar-automaticamente')} />
          <Toggle checked={active} onChange={setActive} label={t('recurringPage.activa')} />
        </div>

        {rule && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            {t('recurringPage.proximo-movimiento-programado')} <strong>{formatDate(rule.nextDate)}</strong>{t('recurringPage.al-cambiar-la-frecuencia-el-proximo-movimiento-m')}
          </p>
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

export function RecurringPage() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const postRecurring = useAppStore((s) => s.postRecurring);
  const skipRecurring = useAppStore((s) => s.skipRecurring);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRule | null>(null);
  const [deleting, setDeleting] = useState<RecurringRule | null>(null);

  const base = data.settings.baseCurrency;
  const accounts = useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a])),
    [data.accounts],
  );
  const categories = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const monthly = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;
    for (const rule of data.recurring.filter((r) => r.active)) {
      const account = accounts.get(rule.accountId);
      if (!account) continue;
      const value =
        convertAmount(rule.amount, account.currency, base, data.exchangeRates, base, todayISO()) *
        MONTHLY_FACTOR[rule.frequency] *
        rule.interval;
      if (rule.kind === 'income') income += value;
      else if (rule.kind === 'expense') expense += value;
      else transfers += value;
    }
    return { income, expense, transfers, net: income - expense };
  }, [data.recurring, accounts, base, data.exchangeRates]);

  const sorted = [...data.recurring].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.nextDate.localeCompare(b.nextDate);
  });

  const register = (rule: RecurringRule) => {
    const count = postRecurring(rule.id);
    if (count > 0) {
      toast.success(
        t('recurringPage.recurrencia-registrada'),
        count === 1
          ? t('recurringPage.createdDetailOne', { name: rule.name, count })
          : t('recurringPage.createdDetailOther', { name: rule.name, count }),
      );
    } else {
      toast.info(t('recurringPage.no-hay-movimientos-pendientes'), t('recurringPage.la-proxima-fecha-aun-no-ha-llegado'));
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.recurring')}
        subtitle={t('recurringPage.automatiza-nominas-alquileres-suscripciones-y-tr')}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            {t('recurringPage.nueva-recurrencia')}
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('recurringPage.ingresos-mensuales')}
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(monthly.income, base)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-400">{t('recurringPage.estimado-segun-recurrencias-activas')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('recurringPage.gastos-mensuales')}
          </p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatMoney(monthly.expense, base)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-400">
            {monthly.transfers > 0
              ? t('recurringPage.transfersEstimate', { amount: formatMoney(monthly.transfers, base) })
              : t('recurringPage.estimado-segun-recurrencias-activas')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('recurringPage.balance-recurrente')}
          </p>
          <p
            className={cn(
              'mt-1 text-xl font-bold',
              monthly.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {formatMoney(monthly.net, base)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-400">{t('recurringPage.ingresos-menos-gastos')}</p>
        </Card>
      </div>

      {sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon="calendar-clock"
            title={t('recurringPage.sin-movimientos-recurrentes')}
            description={t('recurringPage.crea-reglas-para-tus-gastos-e-ingresos-fijos-cou')}
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                {t('recurringPage.crear-recurrencia')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {sorted.map((rule) => {
            const account = accounts.get(rule.accountId);
            const toAccount = rule.toAccountId ? accounts.get(rule.toAccountId) : null;
            const category = rule.categoryId ? categories.get(rule.categoryId) : null;
            const pending = pendingRecurring(rule);
            const icon = category?.icon ?? (rule.kind === 'transfer' ? 'arrow-left-right' : rule.kind === 'income' ? 'trending-up' : 'receipt');
            const color = category?.color ?? (rule.kind === 'income' ? '#10b981' : rule.kind === 'transfer' ? '#6366f1' : '#f43f5e');
            return (
              <Card key={rule.id} className={cn('p-4', !rule.active && 'opacity-60')}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${color}18`, color }}
                    >
                      {rule.kind === 'transfer' ? (
                        <ArrowRightLeft className="h-5 w-5" />
                      ) : (
                        <span className="text-sm font-bold">
                          {rule.kind === 'income' ? '+' : '−'}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink-900 dark:text-white">
                          {rule.name}
                        </p>
                        {pending && <Badge tone="warning">{t('recurringPage.pendiente')}</Badge>}
                        {!rule.active && <Badge tone="neutral">{t('recurringPage.pausada')}</Badge>}
                        {!rule.autoPost && rule.active && <Badge tone="neutral">{t('recurringPage.manual')}</Badge>}
                        <Badge tone="brand">
                          {rule.interval > 1 ? `cada ${rule.interval} ` : ''}
                          {frequencyLabel(rule.frequency)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-ink-500 dark:text-ink-400">
                        {account ? `${account.name}${toAccount ? ` → ${toAccount.name}` : ''}` : t('common.account')}
                        {category ? ` · ${category.name}` : ''}
                        {' · '}
                        {t('recurringPage.proximo')} <strong>{formatDateMedium(rule.nextDate)}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p
                      className={cn(
                        'text-sm font-bold',
                        rule.kind === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : rule.kind === 'transfer'
                            ? 'text-brand-600 dark:text-brand-300'
                            : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {rule.kind === 'income' ? '+' : rule.kind === 'expense' ? '−' : ''}
                      {formatMoney(rule.amount, account?.currency ?? base)}
                    </p>
                    <div className="flex items-center gap-1">
                      {pending && rule.active && (
                        <Button size="sm" variant="outline" onClick={() => register(rule)} icon={<Check className="h-3.5 w-3.5" />}>
                          {t('recurringPage.registrar')}
                        </Button>
                      )}
                      {pending && (
                        <Button size="sm" variant="ghost" onClick={() => skipRecurring(rule.id)} icon={<SkipForward className="h-3.5 w-3.5" />}>
                          {t('recurringPage.saltar')}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => {
                          setEditing(rule);
                          setFormOpen(true);
                        }}
                        aria-label={t('common.edit')}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          mutate((draft) => {
                            const target = draft.recurring.find((r) => r.id === rule.id);
                            if (target) target.active = !target.active;
                          })
                        }
                        aria-label={rule.active ? t('recurringPage.pause') : t('recurringPage.resume')}
                      >
                        {rule.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="hover:text-rose-600"
                        onClick={() => setDeleting(rule)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <RecurringForm open={formOpen} onClose={() => setFormOpen(false)} rule={editing} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          mutate((draft) => {
            draft.recurring = draft.recurring.filter((r) => r.id !== deleting.id);
          });
          toast.success(t('recurringPage.recurrencia-eliminada'));
          setDeleting(null);
        }}
        title={t('recurringPage.eliminar-recurrencia')}
        message={t('recurringPage.los-movimientos-ya-registrados-se-conservaran-so')}
      />
    </div>
  );
}
