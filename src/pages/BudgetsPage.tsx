import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Budget } from '../types';
import { useAppStore } from '../store/useAppStore';
import { newId } from '../lib/id';
import {
  budgetSpent,
  categoryDescendants,
  spendingByCategory,
} from '../lib/finance';
import { parseAmount, toAmountInput, formatMoney, formatPercent } from '../lib/money';
import {
  currentMonthKey,
  monthLabel,
  monthStartISO,
  monthEndISO,
  shiftMonthKey,
} from '../lib/dates';
import { AppIcon } from '../lib/icons';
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
  Toggle,
  cn,
} from '../components/ui';
import { buildCategoryOptions } from '../lib/categoryTree';
import { toast } from '../store/useToast';
import { t } from '../i18n';


function BudgetForm({
  open,
  onClose,
  budget,
  defaultMonth,
  defaultCategoryId,
}: {
  open: boolean;
  onClose: () => void;
  budget?: Budget | null;
  defaultMonth: string;
  defaultCategoryId?: string;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const [month, setMonth] = useState(defaultMonth);
  const [categoryId, setCategoryId] = useState('');
  const [limit, setLimit] = useState('');
  const [rollover, setRollover] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMonth(budget?.month ?? defaultMonth);
    setCategoryId(budget?.categoryId ?? defaultCategoryId ?? '');
    setLimit(budget ? toAmountInput(budget.limit) : '');
    setRollover(budget?.rollover ?? false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, budget?.id, defaultMonth, defaultCategoryId]);

  const options = useMemo(
    () => buildCategoryOptions(data.categories, 'expense'),
    [data.categories],
  );

  const used = new Set(
    data.budgets
      .filter((b) => b.month === month && b.id !== budget?.id)
      .map((b) => b.categoryId),
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(limit);
    if (!categoryId) {
      setError(t('budgets.selecciona-una-categoria'));
      return;
    }
    if (value === null || value <= 0) {
      setError(t('budgets.el-limite-debe-ser-mayor-que-cero'));
      return;
    }
    if (used.has(categoryId)) {
      setError(t('budgets.ya-existe-un-presupuesto-para-esa-categoria-en-e'));
      return;
    }
    if (budget) {
      mutate((draft) => {
        const index = draft.budgets.findIndex((b) => b.id === budget.id);
        if (index >= 0) {
          draft.budgets[index] = { ...draft.budgets[index], month, categoryId, limit: value, rollover };
        }
      });
      toast.success(t('budgets.presupuesto-actualizado'));
    } else {
      mutate((draft) => {
        draft.budgets.push({
          id: newId(),
          month,
          categoryId,
          limit: value,
          rollover,
        });
      });
      toast.success(t('budgets.presupuesto-creado'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={budget ? t('budgets.editar-presupuesto') : t('budgets.nuevo-presupuesto')}
      description={t('budgets.define-cuanto-quieres-gastar-como-maximo-en-una')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="budget-form">
            {budget ? t('categories.guardar-cambios') : t('budgets.crear-presupuesto')}
          </Button>
        </>
      }
    >
      <form id="budget-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.month')} required>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </Field>
          <Field label={t('budgets.limite-mensual')} required>
            <Input
              inputMode="decimal"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="0,00"
              autoFocus={Boolean(budget)}
            />
          </Field>
        </div>

        <Field label={t('common.category')} required>
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">{t('budgets.selecciona-una-categoria-2')}</option>
            {options.map((option) => (
              <option key={option.id} value={option.id} disabled={used.has(option.id)}>
                {'· '.repeat(option.depth)}
                {option.name}
                {used.has(option.id) ? ` ${t('budgets.alreadyBudgeted')}` : ''}
              </option>
            ))}
          </Select>
        </Field>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3.5 dark:border-white/10">
          <input
            type="checkbox"
            checked={rollover}
            onChange={(e) => setRollover(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            <span className="flex items-center gap-1.5 text-sm font-medium text-ink-800 dark:text-ink-100">
              <RotateCcw className="h-3.5 w-3.5" /> {t('budgets.arrastrar-sobrante')}
            </span>
            <span className="mt-0.5 block text-xs text-ink-500 dark:text-ink-400">
              {t('budgets.si-el-mes-anterior-te-sobro-presupuesto-se-sumar')}
            </span>
          </span>
        </label>

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export function BudgetsPage() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const [month, setMonth] = useState(currentMonthKey());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [defaultCategory, setDefaultCategory] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState<Budget | null>(null);

  const base = data.settings.baseCurrency;
  const categories = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const previousMonth = shiftMonthKey(month, -1);

  const rows = useMemo(() => {
    return data.budgets
      .filter((b) => b.month === month)
      .map((budget) => {
        const spent = budgetSpent(
          budget,
          data.transactions,
          data.accounts,
          data.exchangeRates,
          base,
          data.categories,
        );
        let carry = 0;
        if (budget.rollover) {
          const prev = data.budgets.find(
            (b) => b.month === previousMonth && b.categoryId === budget.categoryId,
          );
          if (prev) {
            const prevSpent = budgetSpent(
              prev,
              data.transactions,
              data.accounts,
              data.exchangeRates,
              base,
              data.categories,
            );
            carry = Math.max(0, prev.limit - prevSpent);
          }
        }
        const available = budget.limit + carry;
        return {
          budget,
          spent,
          carry,
          available,
          remaining: available - spent,
          pct: available > 0 ? spent / available : spent > 0 ? 9.99 : 0,
          category: categories.get(budget.categoryId),
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [
    data.budgets,
    data.transactions,
    data.accounts,
    data.exchangeRates,
    data.categories,
    base,
    month,
    previousMonth,
    categories,
  ]);

  const totals = useMemo(() => {
    const limit = rows.reduce((sum, r) => sum + r.available, 0);
    const spent = rows.reduce((sum, r) => sum + r.spent, 0);
    return { limit, spent, remaining: limit - spent };
  }, [rows]);

  const unbudgeted = useMemo(() => {
    const spending = spendingByCategory(
      data.transactions,
      data.accounts,
      data.exchangeRates,
      base,
      monthStartISO(month),
      monthEndISO(month),
    );
    const covered = new Set<string>();
    for (const budget of data.budgets.filter((b) => b.month === month)) {
      for (const id of categoryDescendants(data.categories, budget.categoryId)) covered.add(id);
    }
    return [...spending.entries()]
      .filter(([categoryId, amount]) => !covered.has(categoryId) && amount > 0)
      .map(([categoryId, amount]) => ({
        category: categories.get(categoryId),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [
    data.transactions,
    data.accounts,
    data.exchangeRates,
    data.budgets,
    data.categories,
    base,
    month,
    categories,
  ]);

  const previousBudgets = data.budgets.filter((b) => b.month === previousMonth);

  const copyPrevious = () => {
    if (previousBudgets.length === 0) return;
    const existing = new Set(
      data.budgets.filter((b) => b.month === month).map((b) => b.categoryId),
    );
    let copied = 0;
    mutate((draft) => {
      for (const prev of previousBudgets) {
        if (existing.has(prev.categoryId)) continue;
        draft.budgets.push({
          id: newId(),
          month,
          categoryId: prev.categoryId,
          limit: prev.limit,
          rollover: prev.rollover,
        });
        copied += 1;
      }
    });
    toast.success(
      copied === 1
        ? t('budgets.copiedOne', { count: copied })
        : t('budgets.copiedOther', { count: copied }),
    );
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.budgets')}
        subtitle={t('budgets.pon-limites-claros-a-tus-categorias-y-detecta-de')}
        actions={
          <>
            {previousBudgets.length > 0 && (
              <Button variant="outline" onClick={copyPrevious} icon={<Copy className="h-4 w-4" />}>
                {t('budgets.copiar-mes-anterior')}
              </Button>
            )}
            <Button
              onClick={() => {
                setEditing(null);
                setDefaultCategory(undefined);
                setFormOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
            >
              {t('budgets.nuevo-presupuesto')}
            </Button>
          </>
        }
      />

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setMonth(shiftMonthKey(month, -1))} aria-label={t('tx.mes-anterior')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="min-w-[170px] text-center text-sm font-semibold text-ink-900 dark:text-white">
            {monthLabel(month)}
          </h2>
          <Button variant="ghost" size="icon" onClick={() => setMonth(shiftMonthKey(month, 1))} aria-label={t('tx.mes-siguiente')}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {month !== currentMonthKey() && (
            <Button variant="ghost" size="sm" onClick={() => setMonth(currentMonthKey())}>
              {t('common.today')}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-ink-500 dark:text-ink-400">{t('budgets.presupuestado')} </span>
            <span className="font-semibold text-ink-900 dark:text-white">{formatMoney(totals.limit, base)}</span>
          </div>
          <div>
            <span className="text-ink-500 dark:text-ink-400">{t('budgets.gastado')} </span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">{formatMoney(totals.spent, base)}</span>
          </div>
          <div>
            <span className="text-ink-500 dark:text-ink-400">{t('budgets.disponible')} </span>
            <span className={cn('font-semibold', totals.remaining >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
              {formatMoney(totals.remaining, base)}
            </span>
          </div>
        </div>
      </Card>

      {totals.limit > 0 && (
        <Card className="mb-4 p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-700 dark:text-ink-200">{t('budgets.progreso-global')}</span>
            <span className="text-ink-500 dark:text-ink-400">
              {formatPercent(totals.limit > 0 ? totals.spent / totals.limit : 0, 0)} consumido
            </span>
          </div>
          <Progress
            className="mt-2"
            value={totals.spent}
            max={totals.limit}
            color={totals.spent > totals.limit ? '#e11d48' : totals.spent / totals.limit > 0.8 ? '#f59e0b' : '#6366f1'}
          />
        </Card>
      )}

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="piggy-bank"
            title={t('budgets.sin-presupuestos-para-este-mes')}
            description={t('budgets.crea-un-limite-por-categoria-para-controlar-tus')}
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                {t('budgets.crear-presupuesto')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map(({ budget, spent, carry, available, remaining, pct, category }) => (
            <Card key={budget.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${category?.color ?? '#6366f1'}18`,
                      color: category?.color ?? '#6366f1',
                    }}
                  >
                    <AppIcon name={category?.icon ?? 'shapes'} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-ink-900 dark:text-white">
                        {category?.name ?? t('common.category')}
                      </p>
                      {carry > 0 && <Badge tone="brand">+{formatMoney(carry, base, { compact: true })} arrastrado</Badge>}
                      {pct > 1 && (
                        <Badge tone="danger">
                          <AlertTriangle className="h-3 w-3" /> {t('budgets.excedido')}
                        </Badge>
                      )}
                      {pct > 0.8 && pct <= 1 && <Badge tone="warning">{t('budgets.al-limite')}</Badge>}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <Progress
                        value={spent}
                        max={available}
                        size="sm"
                        color={pct > 1 ? '#e11d48' : pct > 0.8 ? '#f59e0b' : category?.color}
                        className="max-w-md"
                      />
                      <span className="whitespace-nowrap text-[11px] font-medium text-ink-500 dark:text-ink-400">
                        {formatPercent(Math.min(pct, 9.99), 0)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-500 dark:text-ink-400">
                      {formatMoney(spent, base)} de {formatMoney(available, base)}
                      <span className={cn('ml-2 font-semibold', remaining >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500')}>
                        {remaining >= 0
                          ? t('budgets.availableSuffix', { amount: formatMoney(remaining, base) })
                          : t('budgets.overSuffix', { amount: formatMoney(-remaining, base) })}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditing(budget);
                      setDefaultCategory(undefined);
                      setFormOpen(true);
                    }}
                    aria-label={t('budgets.editar-presupuesto')}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeleting(budget)}
                    aria-label={t('budgets.eliminar-presupuesto')}
                    className="hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {unbudgeted.length > 0 && (
        <Card className="mt-4 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
                {t('budgets.gastos-sin-presupuesto')}
              </h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('budgets.estas-categorias-tienen-gastos-este-mes-pero-nin')}
              </p>
            </div>
            <PiggyBank className="h-5 w-5 text-ink-300" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unbudgeted.map(({ category, amount }) => (
              <button
                key={category?.id ?? 'uncategorized'}
                type="button"
                onClick={() => {
                  if (!category) return;
                  setEditing(null);
                  setDefaultCategory(category.id);
                  setFormOpen(true);
                }}
                className="flex items-center justify-between rounded-xl border border-dashed border-ink-200 p-3 text-left transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-white/10 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/[0.04]"
              >
                <span className="flex items-center gap-2 text-xs font-medium text-ink-700 dark:text-ink-200">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${category?.color ?? '#94a3b8'}18`, color: category?.color ?? '#94a3b8' }}
                  >
                    <AppIcon name={category?.icon ?? 'shapes'} className="h-3.5 w-3.5" />
                  </span>
                  {category?.name ?? t('recurringPage.sin-categoria')}
                </span>
                <span className="text-xs font-semibold text-ink-600 dark:text-ink-300">
                  {formatMoney(amount, base, { compact: true })}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <BudgetForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        budget={editing}
        defaultMonth={month}
        defaultCategoryId={defaultCategory}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          mutate((draft) => {
            draft.budgets = draft.budgets.filter((b) => b.id !== deleting.id);
          });
          toast.success(t('budgets.presupuesto-eliminado'));
          setDeleting(null);
        }}
        title={t('budgets.eliminar-presupuesto')}
        message={t('budgets.el-presupuesto-se-eliminara-de-este-mes-los-movi')}
      />
    </div>
  );
}
