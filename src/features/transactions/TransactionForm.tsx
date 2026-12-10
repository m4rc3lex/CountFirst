import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Tag as TagIcon, Wallet } from 'lucide-react';
import type { Transaction } from '../../types';
import { makeTransaction, useAppStore } from '../../store/useAppStore';
import { newId } from '../../lib/id';
import { todayISO } from '../../lib/dates';
import { parseAmount, toAmountInput } from '../../lib/money';
import { buildCategoryOptions, categoryById } from '../../lib/categoryTree';
import { AppIcon } from '../../lib/icons';
import { Button, Field, Input, Modal, Segmented, Select, Textarea, cn } from '../../components/ui';
import { toast } from '../../store/useToast';
import { t } from '../../i18n';


export function TransactionForm({
  open,
  onClose,
  transaction,
  defaultKind = 'expense',
  defaultDate,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  defaultKind?: 'income' | 'expense';
  defaultDate?: string;
  defaultAccountId?: string;
}) {
  const data = useAppStore((s) => s.data);
  const mutate = useAppStore((s) => s.mutate);

  const accounts = useMemo(
    () => (data?.accounts ?? []).filter((a) => !a.archived),
    [data?.accounts],
  );
  const tags = data?.tags ?? [];
  const base = data?.settings.baseCurrency ?? 'EUR';

  const [kind, setKind] = useState<'income' | 'expense'>(defaultKind);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(defaultDate ?? todayISO());
  const [accountId, setAccountId] = useState(defaultAccountId ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [payee, setPayee] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setKind(transaction.kind === 'income' ? 'income' : 'expense');
      setAmount(toAmountInput(transaction.amount));
      setDate(transaction.date);
      setAccountId(transaction.accountId);
      setCategoryId(transaction.categoryId ?? '');
      setPayee(transaction.payee);
      setNotes(transaction.notes);
      setSelectedTags(transaction.tags);
    } else {
      setKind(defaultKind);
      setAmount('');
      setDate(defaultDate ?? todayISO());
      setAccountId(defaultAccountId ?? accounts.find((a) => !a.archived)?.id ?? '');
      setCategoryId('');
      setPayee('');
      setNotes('');
      setSelectedTags([]);
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transaction?.id, defaultKind, defaultDate, defaultAccountId]);

  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const categoryOptions = useMemo(
    () => buildCategoryOptions(data?.categories ?? [], kind),
    [data?.categories, kind],
  );
  const selectedCategory = categoryById(data?.categories ?? [], categoryId || null);

  const changeKind = (next: 'income' | 'expense') => {
    setKind(next);
    const current = categoryById(data?.categories ?? [], categoryId || null);
    if (current && current.kind !== next) setCategoryId('');
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!data) return;
    const value = parseAmount(amount);
    if (value === null || value <= 0) {
      setError(t('goals.introduce-un-importe-mayor-que-cero'));
      return;
    }
    if (!accountId) {
      setError(t('recurringPage.selecciona-una-cuenta'));
      return;
    }
    if (!date) {
      setError(t('txform.selecciona-una-fecha'));
      return;
    }
    const now = new Date().toISOString();
    if (transaction) {
      mutate((draft) => {
        const index = draft.transactions.findIndex((t) => t.id === transaction.id);
        if (index >= 0) {
          draft.transactions[index] = {
            ...draft.transactions[index],
            kind,
            amount: value,
            date,
            accountId,
            categoryId: categoryId || null,
            payee: payee.trim(),
            notes: notes.trim(),
            tags: selectedTags,
            updatedAt: now,
          };
        }
      });
      toast.success(t('txform.movimiento-actualizado'));
    } else {
      mutate((draft) => {
        draft.transactions.push(
          makeTransaction({
            id: newId(),
            kind,
            amount: value,
            date,
            accountId,
            categoryId: categoryId || null,
            payee: payee.trim(),
            notes: notes.trim(),
            tags: selectedTags,
          }),
        );
      });
      toast.success(kind === 'income' ? t('txform.ingreso-registrado') : t('txform.gasto-registrado'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? t('txform.editar-movimiento') : t('dash.nuevo-movimiento')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="transaction-form">
            {transaction ? t('categories.guardar-cambios') : t('txform.registrar-movimiento')}
          </Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={submit} className="space-y-5">
        <div className="flex justify-center">
          <Segmented
            value={kind}
            onChange={changeKind}
            options={[
              {
                value: 'expense',
                label: t('recurringPage.gasto'),
                icon: <ArrowUpRight className="h-4 w-4" />,
              },
              {
                value: 'income',
                label: t('recurringPage.ingreso'),
                icon: <ArrowDownLeft className="h-4 w-4" />,
              },
            ]}
            className="w-full max-w-xs"
          />
        </div>

        <div className="rounded-2xl border border-ink-200 bg-ink-50/60 p-5 text-center dark:border-white/[0.07] dark:bg-white/[0.03]">
          <label htmlFor="tx-amount" className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            {t('common.amount')}
          </label>
          <div className="mt-1 flex items-center justify-center gap-2">
            <input
              id="tx-amount"
              autoFocus
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              className={cn(
                'w-full max-w-[240px] bg-transparent text-center text-4xl font-bold tracking-tight outline-none placeholder:text-ink-300 dark:placeholder:text-ink-600',
                kind === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-900 dark:text-white',
              )}
            />
            <span className="mt-1 text-sm font-semibold text-ink-400">{account?.currency ?? base}</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.date')} required>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pl-9"
              />
            </div>
          </Field>
          <Field label={t('common.account')} required>
            <div className="relative">
              <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="pl-9"
              >
                <option value="">{t('txform.selecciona-cuenta')}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
            </div>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
          <Field label={t('txform.beneficiario-comercio')}>
            <Input
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder={t('txform.ej-supermercado')}
            />
          </Field>
        </div>

        {selectedCategory && (
          <div className="flex items-center gap-2 text-xs text-ink-500">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md"
              style={{ backgroundColor: `${selectedCategory.color}20`, color: selectedCategory.color }}
            >
              <AppIcon name={selectedCategory.icon} className="h-3.5 w-3.5" />
            </span>
            {selectedCategory.name}
            <span className="text-ink-400">·</span>
            <span>{kind === 'income' ? t('recurringPage.ingreso') : t('recurringPage.gasto')}</span>
          </div>
        )}

        <Field label={t('common.notes')}>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('txform.detalles-opcionales')}
            rows={2}
          />
        </Field>

        {tags.length > 0 && (
          <div>
            <p className="label flex items-center gap-1.5">
              <TagIcon className="h-3.5 w-3.5" /> {t('common.tags')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const active = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      setSelectedTags((prev) =>
                        active ? prev.filter((id) => id !== tag.id) : [...prev, tag.id],
                      )
                    }
                    className={cn(
                      'chip border transition',
                      active
                        ? 'border-transparent text-white'
                        : 'border-ink-200 text-ink-600 hover:border-ink-300 dark:border-white/10 dark:text-ink-300',
                    )}
                    style={active ? { backgroundColor: tag.color } : undefined}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {accounts.length === 0 && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            {t('txform.necesitas-crear-una-cuenta-antes-de-registrar-mo')}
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
