import { useEffect, useMemo, useState } from 'react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { CalendarDays, Pencil, Plus, Target, Trash2, TrendingUp, Wallet } from 'lucide-react';
import type { Goal } from '../types';
import { useAppStore } from '../store/useAppStore';
import { newId } from '../lib/id';
import { parseAmount, toAmountInput, formatMoney, formatPercent, convertAmount } from '../lib/money';
import { goalProgress } from '../lib/finance';
import { CURRENCIES, currencyName } from '../lib/currencies';
import { formatDateMedium, todayISO } from '../lib/dates';
import { AppIcon } from '../lib/icons';
import {
  Badge,
  Button,
  Card,
  ColorPicker,
  ConfirmDialog,
  EmptyState,
  Field,
  IconPicker,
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


function GoalForm({
  open,
  onClose,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  goal?: Goal | null;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const base = data.settings.baseCurrency;
  const accounts = data.accounts.filter((a) => !a.archived);

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [currency, setCurrency] = useState(base);
  const [accountId, setAccountId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [color, setColor] = useState('#10b981');
  const [icon, setIcon] = useState('target');
  const [notes, setNotes] = useState('');
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(goal?.name ?? '');
    setTarget(goal ? toAmountInput(goal.targetAmount) : '');
    setCurrency(goal?.currency ?? base);
    setAccountId(goal?.accountId ?? '');
    setDeadline(goal?.deadline ?? '');
    setColor(goal?.color ?? '#10b981');
    setIcon(goal?.icon ?? 'target');
    setNotes('');
    setArchived(goal?.archived ?? false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(target);
    if (!name.trim()) {
      setError(t('goals.ponle-un-nombre-a-la-meta'));
      return;
    }
    if (value === null || value <= 0) {
      setError(t('goals.el-objetivo-debe-ser-mayor-que-cero'));
      return;
    }
    if (goal) {
      mutate((draft) => {
        const index = draft.goals.findIndex((g) => g.id === goal.id);
        if (index >= 0) {
          draft.goals[index] = {
            ...draft.goals[index],
            name: name.trim(),
            targetAmount: value,
            currency,
            accountId: accountId || null,
            deadline: deadline || null,
            color,
            icon,
            archived,
          };
        }
      });
      toast.success(t('goals.meta-actualizada'));
    } else {
      mutate((draft) => {
        draft.goals.push({
          id: newId(),
          name: name.trim(),
          targetAmount: value,
          currency,
          accountId: accountId || null,
          deadline: deadline || null,
          color,
          icon,
          archived: false,
          createdAt: new Date().toISOString(),
        });
      });
      toast.success(t('goals.meta-creada'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? t('goals.editar-meta') : t('goals.nueva-meta-de-ahorro')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="goal-form">
            {goal ? t('categories.guardar-cambios') : t('goals.create')}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.name')} required>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('goals.ej-fondo-de-emergencia')}
            />
          </Field>
          <Field label={t('goals.objetivo')} required>
            <Input
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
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
          <Field label={t('goals.fecha-limite')} hint={t('accounts.opcional')}>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="pl-9"
              />
            </div>
          </Field>
        </div>

        <Field label={t('goals.cuenta-vinculada')} hint={t('goals.opcional-solo-informativo-el-progreso-se-calcula')}>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">{t('goals.sin-cuenta-vinculada')}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('common.description')}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder={t('accounts.opcional')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.color')}>
            <ColorPicker value={color} onChange={setColor} />
          </Field>
          <Field label={t('common.icon')}>
            <IconPicker value={icon} onChange={setIcon} />
          </Field>
        </div>

        {goal && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink-200 p-3 dark:border-white/10">
            <input
              type="checkbox"
              checked={archived}
              onChange={(e) => setArchived(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
            />
            <span className="text-sm text-ink-700 dark:text-ink-200">{t('goals.archivar-meta')}</span>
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

function ContributionForm({
  open,
  onClose,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  goal: Goal | null;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmount('');
    setDate(todayISO());
    setNote('');
    setError(null);
  }, [open, goal?.id]);

  if (!goal) return null;
  const saved = goalProgress(goal, data.goalContributions);
  const remaining = Math.max(0, goal.targetAmount - saved);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null || value <= 0) {
      setError(t('goals.introduce-un-importe-mayor-que-cero'));
      return;
    }
    mutate((draft) => {
      draft.goalContributions.push({
        id: newId(),
        goalId: goal.id,
        date,
        amount: value,
        note: note.trim(),
      });
    });
    toast.success(t('goals.aportacion-registrada'));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('goals.contributeTo', { name: goal.name })}
      description={t('goals.remainingToGoal', { amount: formatMoney(remaining, goal.currency) })}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="contribution-form" icon={<TrendingUp className="h-4 w-4" />}>
            {t('goals.aportar')}
          </Button>
        </>
      }
    >
      <form id="contribution-form" onSubmit={submit} className="space-y-4">
        <Field label={t('common.amount')} required>
          <Input
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0,00"
          />
        </Field>
        <Field label={t('common.date')}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={t('goals.nota')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('accounts.opcional')} />
        </Field>
        <div className="flex gap-2">
          {[25, 50, 100].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => setAmount(toAmountInput(Math.round(remaining * (pct / 100) * 100) / 100))}
              className="flex-1 rounded-lg border border-ink-200 py-1.5 text-xs font-medium text-ink-600 transition hover:bg-ink-50 dark:border-white/10 dark:text-ink-300 dark:hover:bg-white/5"
            >
              {pct}{t('goals.restante')}
            </button>
          ))}
        </div>
        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export function GoalsPage() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const deleteGoal = useAppStore((s) => s.deleteGoal);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [contributing, setContributing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const base = data.settings.baseCurrency;
  const active = data.goals.filter((g) => !g.archived);
  const archived = data.goals.filter((g) => g.archived);
  const accounts = new Map(data.accounts.map((a) => [a.id, a]));

  const totals = useMemo(() => {
    let saved = 0;
    let target = 0;
    for (const goal of data.goals.filter((g) => !g.archived)) {
      saved += convertAmount(
        goalProgress(goal, data.goalContributions),
        goal.currency,
        base,
        data.exchangeRates,
        base,
      );
      target += convertAmount(goal.targetAmount, goal.currency, base, data.exchangeRates, base);
    }
    return { saved, target, pct: target > 0 ? saved / target : 0 };
  }, [data.goals, data.goalContributions, base, data.exchangeRates]);

  const renderGoal = (goal: Goal) => {
    const saved = goalProgress(goal, data.goalContributions);
    const pct = goal.targetAmount > 0 ? saved / goal.targetAmount : 0;
    const remaining = Math.max(0, goal.targetAmount - saved);
    const account = goal.accountId ? accounts.get(goal.accountId) : null;
    const days = goal.deadline
      ? differenceInCalendarDays(parseISO(goal.deadline), new Date())
      : null;
    const contributions = data.goalContributions
      .filter((c) => c.goalId === goal.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const isExpanded = expanded === goal.id;
    return (
      <Card key={goal.id} className={cn('p-5', goal.archived && 'opacity-60')}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: goal.color }}
            >
              <AppIcon name={goal.icon} className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink-900 dark:text-white">{goal.name}</p>
                {goal.archived && <Badge tone="neutral">{t('goals.archivada')}</Badge>}
                {pct >= 1 && <Badge tone="success">{t('goals.completada')}</Badge>}
              </div>
              {account ? (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-500 dark:text-ink-400">
                  <Wallet className="h-3 w-3" /> {account.name}
                </p>
              ) : (
                <p className="mt-0.5 text-[11px] text-ink-400">{t('goals.sin-cuenta-vinculada')}</p>
              )}
            </div>
          </div>
          {days !== null && (
            <Badge tone={days < 0 ? 'danger' : days < 30 ? 'warning' : 'neutral'}>
              {days < 0
                ? t('goals.daysOverdue', { count: Math.abs(days) })
                : days === 1
                  ? t('goals.daysLeftOne', { count: days })
                  : t('goals.daysLeftOther', { count: days })}
            </Badge>
          )}
        </div>

        <div className="mt-4">
          <div className="flex items-end justify-between">
            <p className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white">
              {formatMoney(saved, goal.currency)}
            </p>
            <p className="text-xs text-ink-500 dark:text-ink-400">
              de {formatMoney(goal.targetAmount, goal.currency)}
            </p>
          </div>
          <Progress className="mt-2" value={saved} max={goal.targetAmount} color={goal.color} />
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-ink-600 dark:text-ink-300">
              {formatPercent(pct, 0)} completado
            </span>
            <span className="text-ink-500 dark:text-ink-400">
              {t('goals.faltan')} {formatMoney(remaining, goal.currency)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-1 border-t border-ink-100 pt-3 dark:border-white/[0.05]">
          <Button size="sm" variant="outline" onClick={() => setContributing(goal)} icon={<Plus className="h-3.5 w-3.5" />}>
            {t('goals.aportar')}
          </Button>
          <button
            type="button"
            onClick={() => setExpanded(isExpanded ? null : goal.id)}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-500 transition hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-white/10"
          >
            {isExpanded
                ? t('goals.hideHistory')
                : contributions.length === 1
                  ? t('goals.contributionsOne', { count: contributions.length })
                  : t('goals.contributionsOther', { count: contributions.length })}
          </button>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setEditing(goal);
                setFormOpen(true);
              }}
              aria-label={t('goals.editar-meta')}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="hover:text-rose-600"
              onClick={() => setDeleting(goal)}
              aria-label={t('goals.eliminar-meta')}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-3 space-y-1.5 rounded-xl bg-ink-50 p-2.5 dark:bg-white/[0.03]">
            {contributions.length === 0 ? (
              <p className="py-2 text-center text-xs text-ink-500">{t('goals.aun-no-hay-aportaciones')}</p>
            ) : (
              contributions.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white dark:hover:bg-white/[0.04]">
                  <div className="min-w-0">
                    <span className="font-medium text-ink-800 dark:text-ink-100">
                      {formatMoney(c.amount, goal.currency)}
                    </span>
                    <span className="ml-2 text-ink-400">{formatDateMedium(c.date)}</span>
                    {c.note && <span className="ml-2 truncate text-ink-400">· {c.note}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      mutate((draft) => {
                        draft.goalContributions = draft.goalContributions.filter((x) => x.id !== c.id);
                      })
                    }
                    className="rounded p-1 text-ink-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label={t('goals.eliminar-aportacion')}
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
        title={t('goals.metas-de-ahorro')}
        subtitle={t('goals.define-objetivos-registra-aportaciones-y-visuali')}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            {t('goals.nueva-meta')}
          </Button>
        }
      />

      {(active.length > 0 || archived.length > 0) && (
        <Card className="mb-4 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              {t('goals.ahorro-total-en-metas')}
            </p>
            <p className="mt-1 text-2xl font-bold text-ink-900 dark:text-white">
              {formatMoney(totals.saved, base)}
            </p>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              de {formatMoney(totals.target, base)} objetivo
            </p>
          </div>
          <div className="w-full sm:w-72">
            <Progress value={totals.saved} max={totals.target || 1} />
            <p className="mt-1.5 text-right text-xs font-semibold text-ink-500 dark:text-ink-400">
              {formatPercent(totals.pct, 0)}
            </p>
          </div>
        </Card>
      )}

      {active.length === 0 && archived.length === 0 ? (
        <Card>
          <EmptyState
            icon="target"
            title={t('goals.sin-metas-todavia')}
            description={t('goals.crea-un-fondo-de-emergencia-ahorra-para-un-viaje')}
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                {t('goals.crear-mi-primera-meta')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{active.map(renderGoal)}</div>
          {archived.length > 0 && (
            <div className="mt-8">
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-500 transition hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
              >
                {t('goals.metas-archivadas')}{archived.length}) {showArchived ? '▾' : '▸'}
              </button>
              {showArchived && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{archived.map(renderGoal)}</div>
              )}
            </div>
          )}
        </>
      )}

      <GoalForm open={formOpen} onClose={() => setFormOpen(false)} goal={editing} />
      <ContributionForm open={Boolean(contributing)} onClose={() => setContributing(null)} goal={contributing} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteGoal(deleting.id);
          toast.success(t('goals.meta-eliminada'));
          setDeleting(null);
        }}
        title={t('goals.eliminar-meta')}
        message={
          <p>
            {t('tx.se-eliminara')} <strong>{deleting?.name}</strong> {t('goals.y-todo-su-historial-de-aportaciones-los-movimien')}
          </p>
        }
      />
    </div>
  );
}
