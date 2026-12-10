import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  HandCoins,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { Debt, DebtType } from '../types';
import { useAppStore } from '../store/useAppStore';
import { newId } from '../lib/id';
import { parseAmount, toAmountInput, formatMoney, formatPercent, convertAmount } from '../lib/money';
import { debtPaid, debtRemaining } from '../lib/finance';
import { CURRENCIES, currencyName } from '../lib/currencies';
import { buildCategoryOptions } from '../lib/categoryTree';
import { formatDateMedium, todayISO } from '../lib/dates';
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
  Progress,
  Select,
  Textarea,
  cn,
} from '../components/ui';
import { toast } from '../store/useToast';
import { t } from '../i18n';


const DEBT_LABELS: Record<DebtType, string> = {
  debt: 'debts.debo',
  receivable: 'debts.me-deben',
};

function DebtForm({
  open,
  onClose,
  debt,
  defaultType,
}: {
  open: boolean;
  onClose: () => void;
  debt?: Debt | null;
  defaultType: DebtType;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const base = data.settings.baseCurrency;
  const accounts = data.accounts.filter((a) => !a.archived);

  const [type, setType] = useState<DebtType>(defaultType);
  const [counterparty, setCounterparty] = useState('');
  const [principal, setPrincipal] = useState('');
  const [currency, setCurrency] = useState(base);
  const [interestRate, setInterestRate] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setType(debt?.type ?? defaultType);
    setCounterparty(debt?.counterparty ?? '');
    setPrincipal(debt ? toAmountInput(debt.principal) : '');
    setCurrency(debt?.currency ?? base);
    setInterestRate(debt?.interestRate ? String(debt.interestRate) : '');
    setStartDate(debt?.startDate ?? todayISO());
    setDueDate(debt?.dueDate ?? '');
    setAccountId(debt?.accountId ?? '');
    setNotes(debt?.notes ?? '');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debt?.id]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(principal);
    if (!counterparty.trim()) {
      setError(t('debts.indica-con-quien-es-la-deuda'));
      return;
    }
    if (value === null || value <= 0) {
      setError(t('recurringPage.el-importe-debe-ser-mayor-que-cero'));
      return;
    }
    const rate = interestRate.trim() ? Number(interestRate.replace(',', '.')) : null;
    if (rate !== null && (!Number.isFinite(rate) || rate < 0)) {
      setError(t('debts.el-interes-no-es-valido'));
      return;
    }
    if (debt) {
      mutate((draft) => {
        const index = draft.debts.findIndex((d) => d.id === debt.id);
        if (index >= 0) {
          draft.debts[index] = {
            ...draft.debts[index],
            type,
            counterparty: counterparty.trim(),
            principal: value,
            currency,
            interestRate: rate,
            startDate,
            dueDate: dueDate || null,
            accountId: accountId || null,
            notes: notes.trim(),
          };
        }
      });
      toast.success(t('debts.deuda-actualizada'));
    } else {
      mutate((draft) => {
        draft.debts.push({
          id: newId(),
          type,
          counterparty: counterparty.trim(),
          principal: value,
          currency,
          interestRate: rate,
          startDate,
          dueDate: dueDate || null,
          accountId: accountId || null,
          notes: notes.trim(),
          status: 'open',
          createdAt: new Date().toISOString(),
        });
      });
      toast.success(t('debts.deuda-registrada'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={debt ? t('debts.editar-deuda') : t('debts.nueva-deuda')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="debt-form">
            {debt ? t('categories.guardar-cambios') : t('recurringPage.registrar')}
          </Button>
        </>
      }
    >
      <form id="debt-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(['debt', 'receivable'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setType(option)}
              className={cn(
                'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition',
                type === option
                  ? 'border-brand-500 bg-brand-50 dark:border-brand-400/60 dark:bg-brand-500/10'
                  : 'border-ink-200 hover:bg-ink-50 dark:border-white/10 dark:hover:bg-white/5',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg',
                  option === 'debt'
                    ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
                )}
              >
                {option === 'debt' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
              </span>
              <span className="text-sm font-semibold text-ink-800 dark:text-ink-100">
                {DEBT_LABELS[option]}
              </span>
              <span className="text-[11px] text-ink-500 dark:text-ink-400">
                {option === 'debt' ? t('debts.dinero-que-debo-a-alguien') : t('debts.dinero-que-alguien-me-debe')}
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === 'debt' ? t('debts.creditor') : t('debts.debtor')} required>
            <Input
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={type === 'debt' ? t('debts.counterpartyPlaceholder') : t('debts.namePlaceholder')}
            />
          </Field>
          <Field label={t('common.amount')} required>
            <Input
              inputMode="decimal"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              placeholder="0,00"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.currency')}>
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {currencyName(c.code)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('debts.interes-anual')} hint={t('accounts.opcional')}>
            <Input
              inputMode="decimal"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
              placeholder={t('debts.ej-5-5')}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('recurringPage.fecha-de-inicio')}>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label={t('debts.vencimiento')} hint={t('accounts.opcional')}>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="pl-9"
              />
            </div>
          </Field>
        </div>

        <Field label={t('debts.cuenta-asociada')} hint={t('debts.se-usara-por-defecto-al-registrar-pagos')}>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">{t('debts.sin-cuenta')}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('common.notes')}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

function PaymentForm({
  open,
  onClose,
  debt,
}: {
  open: boolean;
  onClose: () => void;
  debt: Debt | null;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const accounts = data.accounts.filter((a) => !a.archived);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [register, setRegister] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const remaining = debt ? debtRemaining(debt, data.debtPayments) : 0;

  useEffect(() => {
    if (!open || !debt) return;
    setAmount(toAmountInput(debtRemaining(debt, data.debtPayments)));
    setDate(todayISO());
    setNote('');
    setRegister(Boolean(debt.accountId));
    setAccountId(debt.accountId ?? accounts[0]?.id ?? '');
    setCategoryId('');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debt?.id]);

  if (!debt) return null;
  const kind = debt.type === 'debt' ? 'expense' : 'income';
  const categoryOptions = buildCategoryOptions(data.categories, kind);
  const account = accounts.find((a) => a.id === accountId);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null || value <= 0) {
      setError(t('goals.introduce-un-importe-mayor-que-cero'));
      return;
    }
    if (register && !accountId) {
      setError(t('debts.selecciona-una-cuenta-para-registrar-el-movimien'));
      return;
    }
    mutate((draft) => {
      const now = new Date().toISOString();
      let transactionId: string | null = null;
      if (register && accountId) {
        transactionId = newId();
        draft.transactions.push({
          id: transactionId,
          date,
          accountId,
          kind,
          amount: value,
          categoryId: categoryId || null,
          payee: debt.counterparty,
          notes: note.trim() || (debt.type === 'debt' ? t('debts.pago-de-deuda') : t('debts.cobro-de-deuda')),
          tags: [],
          createdAt: now,
          updatedAt: now,
        });
      }
      draft.debtPayments.push({
        id: newId(),
        debtId: debt.id,
        date,
        amount: value,
        note: note.trim(),
        transactionId,
      });
      const target = draft.debts.find((d) => d.id === debt.id);
      if (target) {
        const paid = debtPaid(
          { ...target, principal: target.principal },
          draft.debtPayments.filter((p) => p.debtId === target.id),
        );
        if (paid >= target.principal - 0.005) target.status = 'closed';
      }
    });
    toast.success(t('debts.pago-registrado'));
    onClose();
  };

  const extra = parseAmount(amount) ?? 0;
  const after = Math.max(0, remaining - extra);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={debt.type === 'debt' ? t('debts.payTo', { name: debt.counterparty }) : t('debts.collectFrom', { name: debt.counterparty })}
      description={t('debts.pendingAmount', { amount: formatMoney(remaining, debt.currency) })}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="payment-form" icon={<Check className="h-4 w-4" />}>
            {debt.type === 'debt' ? t('debts.registerPayment') : t('debts.registerCollection')}
          </Button>
        </>
      }
    >
      <form id="payment-form" onSubmit={submit} className="space-y-4">
        <Field label={t('common.amount')} required>
          <Input
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.date')}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={t('goals.nota')}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('accounts.opcional')} />
          </Field>
        </div>

        <p className="rounded-xl bg-ink-50 p-3 text-xs text-ink-600 dark:bg-white/[0.03] dark:text-ink-300">
          {t('debts.despues-de-este-pago-quedaran')}{' '}
          <strong>{formatMoney(after, debt.currency)}</strong> {t('debts.pendientes')}
        </p>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3 dark:border-white/10">
          <input
            type="checkbox"
            checked={register}
            onChange={(e) => setRegister(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            <span className="block text-sm font-medium text-ink-800 dark:text-ink-100">
              {t('debts.registrar-movimiento-en-una-cuenta')}
            </span>
            <span className="block text-xs text-ink-500 dark:text-ink-400">
              {debt.type === 'debt'
                ? t('debts.se-creara-un-gasto-en-la-cuenta-seleccionada')
                : t('debts.se-creara-un-ingreso-en-la-cuenta-seleccionada')}
            </span>
          </span>
        </label>

        {register && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('common.account')}>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
            </Field>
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
            {account && account.currency !== debt.currency && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 sm:col-span-2">
                {t('debts.la-cuenta-esta-en')} {account.currency} {t('debts.y-la-deuda-en')} {debt.currency}{t('debts.el-movimiento-se-registrara-por-el-importe-indic')}
              </p>
            )}
          </div>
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

export function DebtsPage() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const deleteDebt = useAppStore((s) => s.deleteDebt);
  const base = data.settings.baseCurrency;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [defaultType, setDefaultType] = useState<DebtType>('debt');
  const [paying, setPaying] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);

  const accounts = new Map(data.accounts.map((a) => [a.id, a]));

  const totals = useMemo(() => {
    let debt = 0;
    let receivable = 0;
    for (const item of data.debts.filter((d) => d.status === 'open')) {
      const value = convertAmount(
        debtRemaining(item, data.debtPayments),
        item.currency,
        base,
        data.exchangeRates,
        base,
      );
      if (item.type === 'debt') debt += value;
      else receivable += value;
    }
    return { debt, receivable, net: receivable - debt };
  }, [data.debts, data.debtPayments, data.exchangeRates, base]);

  const open = data.debts.filter((d) => d.status === 'open');
  const closed = data.debts.filter((d) => d.status === 'closed');

  const renderDebt = (debt: Debt) => {
    const paid = debtPaid(debt, data.debtPayments);
    const remaining = debtRemaining(debt, data.debtPayments);
    const pct = debt.principal > 0 ? paid / debt.principal : 0;
    const account = debt.accountId ? accounts.get(debt.accountId) : null;
    const payments = data.debtPayments
      .filter((p) => p.debtId === debt.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const isExpanded = expanded === debt.id;
    return (
      <Card key={debt.id} className={cn('p-5', debt.status === 'closed' && 'opacity-70')}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-xl',
                debt.type === 'debt'
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
              )}
            >
              <HandCoins className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900 dark:text-white">{debt.counterparty}</p>
              <p className="text-[11px] text-ink-500 dark:text-ink-400">
                {t(DEBT_LABELS[debt.type])}
                {debt.interestRate ? ` ${t('debts.annualRate', { rate: debt.interestRate })}` : ''}
                {debt.dueDate ? ` ${t('debts.dueDate', { date: formatDateMedium(debt.dueDate) })}` : ''}
              </p>
            </div>
          </div>
          <Badge tone={debt.status === 'closed' ? 'success' : debt.type === 'debt' ? 'danger' : 'success'}>
            {debt.status === 'closed' ? t('debts.settled') : t('debts.paidPercent', { percent: formatPercent(pct, 0) })}
          </Badge>
        </div>

        <div className="mt-4 flex items-end justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-400">
              {debt.type === 'debt' ? t('debts.pendiente-de-pagar') : t('debts.pendiente-de-cobrar')}
            </p>
            <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">
              {formatMoney(remaining, debt.currency)}
            </p>
          </div>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            de {formatMoney(debt.principal, debt.currency)}
          </p>
        </div>
        <Progress
          className="mt-2"
          value={paid}
          max={debt.principal}
          color={debt.type === 'debt' ? '#f43f5e' : '#10b981'}
        />

        {account && (
          <p className="mt-2 flex items-center gap-1 text-[11px] text-ink-500 dark:text-ink-400">
            <Wallet className="h-3 w-3" /> {t('debts.cuenta-asociada-2')} {account.name}
          </p>
        )}
        {debt.notes && <p className="mt-1 text-[11px] text-ink-400">{debt.notes}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-ink-100 pt-3 dark:border-white/[0.05]">
          {debt.status === 'open' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPaying(debt)}
              icon={<Plus className="h-3.5 w-3.5" />}
            >
              {debt.type === 'debt' ? t('common.pay') : t('common.collect')}
            </Button>
          )}
          <button
            type="button"
            onClick={() => setExpanded(isExpanded ? null : debt.id)}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-500 transition hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-white/10"
          >
            {payments.length} pago{payments.length === 1 ? '' : 's'} <ChevronDown className={cn('inline h-3 w-3 transition', isExpanded && 'rotate-180')} />
          </button>
          <div className="ml-auto flex items-center gap-1">
            {debt.status === 'open' ? (
              <Button
                variant="ghost"
                size="icon-sm"
                title={t('debts.marcar-como-saldada')}
                onClick={() =>
                  mutate((draft) => {
                    const target = draft.debts.find((d) => d.id === debt.id);
                    if (target) target.status = 'closed';
                  })
                }
                aria-label={t('debts.marcar-como-saldada')}
              >
                <Check className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  mutate((draft) => {
                    const target = draft.debts.find((d) => d.id === debt.id);
                    if (target) target.status = 'open';
                  })
                }
              >
                {t('debts.reabrir')}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setEditing(debt);
                setDefaultType(debt.type);
                setFormOpen(true);
              }}
              aria-label={t('debts.editar-deuda')}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="hover:text-rose-600"
              onClick={() => setDeleting(debt)}
              aria-label={t('debts.eliminar-deuda')}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-3 space-y-1.5 rounded-xl bg-ink-50 p-2.5 dark:bg-white/[0.03]">
            {payments.length === 0 ? (
              <p className="py-2 text-center text-xs text-ink-500">{t('debts.sin-pagos-registrados')}</p>
            ) : (
              payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white dark:hover:bg-white/[0.04]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-ink-800 dark:text-ink-100">
                      {formatMoney(payment.amount, debt.currency)}
                    </span>
                    <span className="ml-2 text-ink-400">{formatDateMedium(payment.date)}</span>
                    {payment.transactionId && (
                      <span className="ml-2 rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        {t('debts.linked')}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      mutate((draft) => {
                        draft.debtPayments = draft.debtPayments.filter((p) => p.id !== payment.id);
                        if (payment.transactionId) {
                          draft.transactions = draft.transactions.filter(
                            (t) => t.id !== payment.transactionId,
                          );
                        }
                        const target = draft.debts.find((d) => d.id === debt.id);
                        if (target) {
                          const stillPaid = debtPaid(
                            target,
                            draft.debtPayments.filter((p) => p.debtId === target.id),
                          );
                          target.status =
                            stillPaid >= target.principal - 0.005 ? 'closed' : 'open';
                        }
                      })
                    }
                    className="rounded p-1 text-ink-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label={t('debts.eliminar-pago')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('debts.deudas-y-prestamos')}
        subtitle={t('debts.controla-lo-que-debes-y-lo-que-te-deben-con-pago')}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDefaultType('debt');
              setFormOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            {t('debts.nueva-deuda')}
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('debts.debo')}
          </p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatMoney(totals.debt, base)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('debts.me-deben')}
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(totals.receivable, base)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('tx.balance')}
          </p>
          <p
            className={cn(
              'mt-1 text-xl font-bold',
              totals.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {formatMoney(totals.net, base)}
          </p>
        </Card>
      </div>

      {open.length === 0 && closed.length === 0 ? (
        <Card>
          <EmptyState
            icon="hand-coins"
            title={t('debts.sin-deudas-registradas')}
            description={t('debts.anade-prestamos-dinero-prestado-o-deudas-pendien')}
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setDefaultType('debt');
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                {t('debts.registrar-deuda')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{open.map(renderDebt)}</div>
          {closed.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowClosed((v) => !v)}
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-500 transition hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
              >
                {t('debts.saldadas')}{closed.length}) {showClosed ? '▾' : '▸'}
              </button>
              {showClosed && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{closed.map(renderDebt)}</div>
              )}
            </div>
          )}
        </>
      )}

      <DebtForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        debt={editing}
        defaultType={defaultType}
      />
      <PaymentForm open={Boolean(paying)} onClose={() => setPaying(null)} debt={paying} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteDebt(deleting.id);
          toast.success(t('debts.deuda-eliminada'));
          setDeleting(null);
        }}
        title={t('debts.eliminar-deuda')}
        message={
          <p>
            {t('debts.se-eliminara-la-deuda-con')} <strong>{deleting?.counterparty}</strong> {t('debts.y-su-historial-de-pagos-los-movimientos-vinculad')}
          </p>
        }
      />
    </div>
  );
}
