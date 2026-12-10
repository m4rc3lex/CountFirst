import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronRight,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../store/useAppStore';
import {
  accountBalanceInBase,
  budgetSpent,
  goalProgress,
  monthTotals,
  netWorth,
  netWorthSeries,
  accountsById,
} from '../lib/finance';
import {
  currentMonthKey,
  formatDate,
  formatDateLong,
  formatDateShort,
  monthEndISO,
  monthLabel,
  monthShortLabel,
  recentMonthKeys,
  shiftMonthKey,
  todayISO,
} from '../lib/dates';
import { formatMoney, formatPercent, toAmountInput } from '../lib/money';
import { pendingRecurring, frequencyLabel } from '../lib/recurring';
import { AppIcon } from '../lib/icons';
import {
  Amount,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Progress,
  cn,
} from '../components/ui';
import { toast } from '../store/useToast';
import { t } from '../i18n';


function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return t('dash.buenas-noches');
  if (hour < 13) return t('dash.buenos-dias');
  if (hour < 20) return t('dash.buenas-tardes');
  return t('dash.buenas-noches');
}

function Kpi({
  label,
  value,
  currency,
  delta,
  deltaLabel,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: number;
  currency: string;
  delta?: number;
  deltaLabel?: string;
  icon: React.ReactNode;
  tone?: 'neutral' | 'income' | 'expense';
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
          {label}
        </p>
        <span
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-lg',
            tone === 'income'
              ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
              : tone === 'expense'
                ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                : 'bg-brand-100 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
          )}
        >
          {icon}
        </span>
      </div>
      <p
        className={cn(
          'mt-2 text-xl font-bold tracking-tight sm:text-2xl',
          tone === 'income'
            ? 'text-emerald-600 dark:text-emerald-400'
            : tone === 'expense'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-ink-900 dark:text-white',
        )}
      >
        {formatMoney(value, currency)}
      </p>
      {delta !== undefined && (
        <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-500 dark:text-ink-400">
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-semibold',
              delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500',
            )}
          >
            {delta >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {formatMoney(Math.abs(delta), currency, { compact: true })}
          </span>
          {deltaLabel}
        </p>
      )}
    </Card>
  );
}

export function DashboardPage() {
  const data = useAppStore((s) => s.data)!;
  const navigate = useNavigate();
  const postRecurring = useAppStore((s) => s.postRecurring);
  const encrypted = useAppStore((s) => s.encrypted);

  const base = data.settings.baseCurrency;
  const month = currentMonthKey();
  const prevMonth = shiftMonthKey(month, -1);
  const today = todayISO();

  const stats = useMemo(() => {
    const totals = monthTotals(data.transactions, data.accounts, data.exchangeRates, base, month);
    const prevTotals = monthTotals(data.transactions, data.accounts, data.exchangeRates, base, prevMonth);
    const worthNow = netWorth(data.accounts, data.transactions, data.exchangeRates, base, today);
    const worthPrev = netWorth(
      data.accounts,
      data.transactions,
      data.exchangeRates,
      base,
      monthEndISO(prevMonth),
    );
    const months = recentMonthKeys(6);
    const series = netWorthSeries(
      data.accounts,
      data.transactions,
      data.exchangeRates,
      base,
      months,
    );
    const chartData = series.map((point) => ({
      label: monthShortLabel(point.month),
      value: Math.round(point.value * 100) / 100,
    }));
    const currentBudgets = data.budgets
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
        return {
          budget,
          spent,
          category: data.categories.find((c) => c.id === budget.categoryId),
          pct: budget.limit > 0 ? spent / budget.limit : 0,
        };
      })
      .sort((a, b) => b.pct - a.pct);
    return {
      totals,
      prevTotals,
      worthNow,
      worthDelta: worthNow - worthPrev,
      chartData,
      currentBudgets,
    };
  }, [
    data.transactions,
    data.accounts,
    data.exchangeRates,
    data.budgets,
    data.categories,
    base,
    month,
    prevMonth,
    today,
  ]);

  const pending = data.recurring.filter((r) => pendingRecurring(r));
  const upcoming = data.recurring
    .filter((r) => r.active)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 4);
  const accountsMap = accountsById(data.accounts);
  const recent = [...data.transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  const activeGoals = data.goals.filter((g) => !g.archived).slice(0, 3);
  const topAccounts = [...data.accounts]
    .filter((a) => !a.archived)
    .sort(
      (a, b) =>
        Math.abs(accountBalanceInBase(b, data.transactions, data.exchangeRates, base, today)) -
        Math.abs(accountBalanceInBase(a, data.transactions, data.exchangeRates, base, today)),
    )
    .slice(0, 4);

  const setupSteps = [
    { done: data.accounts.length > 0, label: t('dash.crea-tu-primera-cuenta'), to: '/accounts' },
    { done: data.transactions.length > 0, label: t('dash.registra-un-movimiento'), to: null },
    { done: data.budgets.length > 0, label: t('dash.define-un-presupuesto'), to: '/budgets' },
    { done: encrypted, label: t('dash.activa-el-cifrado'), to: '/settings' },
  ];
  const setupDone = setupSteps.every((s) => s.done);

  const registerPending = (id: string, name: string) => {
    const count = postRecurring(id);
    if (count > 0) toast.success(t('dash.movimiento-registrado'), count === 1
      ? t('dash.postedDetailOne', { name, count })
      : t('dash.postedDetailOther', { name, count }));
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">
            {greeting()}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink-900 dark:text-white sm:text-[28px]">
            {t('dash.tu-resumen-de')} {monthLabel(month, 'MMMM')}
          </h1>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
            {formatDateLong(today)} {t('dash.todos-los-importes-en')} {base}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate('/transactions?transfer=1')}
            icon={<ArrowLeftRight className="h-4 w-4" />}
          >
            {t('dash.transferir')}
          </Button>
          <Button onClick={() => navigate('/transactions?new=1')} icon={<Plus className="h-4 w-4" />}>
            {t('dash.nuevo-movimiento')}
          </Button>
        </div>
      </div>

      {pending.length > 0 && (
        <Card className="mb-4 border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/20 dark:bg-amber-500/[0.06]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                <CalendarClock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  {pending.length} movimiento{pending.length === 1 ? '' : 's'} recurrente
                  {pending.length === 1 ? '' : 's'} pendiente{pending.length === 1 ? '' : 's'} {t('dash.de-registrar')}
                </p>
                <p className="text-xs text-amber-700/80 dark:text-amber-300/70">
                  {pending.slice(0, 3).map((r) => r.name).join(' · ')}
                  {pending.length > 3 ? '…' : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {pending.slice(0, 2).map((rule) => (
                <Button
                  key={rule.id}
                  size="sm"
                  variant="outline"
                  className="border-amber-300 bg-white/60 text-amber-800 hover:bg-white dark:border-amber-500/30 dark:bg-transparent dark:text-amber-200"
                  icon={<Check className="h-3.5 w-3.5" />}
                  onClick={() => registerPending(rule.id, rule.name)}
                >
                  {rule.name}
                </Button>
              ))}
              <Button
                size="sm"
                variant="ghost"
                className="text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/10"
                onClick={() => navigate('/recurring')}
              >
                {t('dash.ver-todos')}
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label={t('dash.patrimonio-neto')}
          value={stats.worthNow}
          currency={base}
          delta={stats.worthDelta}
          deltaLabel={t('dash.este-mes')}
          icon={<Wallet className="h-4 w-4" />}
        />
        <Kpi
          label={t('dash.ingresos-del-mes')}
          value={stats.totals.income}
          currency={base}
          delta={stats.totals.income - stats.prevTotals.income}
          deltaLabel={t('dash.vsPrevMonth')}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="income"
        />
        <Kpi
          label={t('dash.gastos-del-mes')}
          value={stats.totals.expense}
          currency={base}
          delta={stats.totals.expense - stats.prevTotals.expense}
          deltaLabel={t('dash.vsPrevMonth')}
          icon={<TrendingDown className="h-4 w-4" />}
          tone="expense"
        />
        <Kpi
          label={t('dash.ahorro-del-mes')}
          value={stats.totals.net}
          currency={base}
          delta={stats.totals.net - stats.prevTotals.net}
          deltaLabel={t('dash.vsPrevMonth')}
          icon={<PiggyBank className="h-4 w-4" />}
          tone={stats.totals.net >= 0 ? 'income' : 'expense'}
        />
      </div>

      {!setupDone && data.accounts.length > 0 && (
        <Card className="mt-4 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-500" />
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('dash.primeros-pasos')}</h3>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {setupSteps.map((step) => (
              <div
                key={step.label}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border p-3 text-xs',
                  step.done
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06] dark:text-emerald-300'
                    : 'border-ink-200 text-ink-600 dark:border-white/10 dark:text-ink-300',
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 items-center justify-center rounded-full',
                    step.done
                      ? 'bg-emerald-500 text-white'
                      : 'border border-ink-300 text-transparent dark:border-white/20',
                  )}
                >
                  <Check className="h-3 w-3" />
                </span>
                {step.done ? (
                  <span className="line-through opacity-70">{step.label}</span>
                ) : step.to ? (
                  <Link to={step.to} className="font-medium hover:underline">
                    {step.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="text-left font-medium hover:underline"
                    onClick={() => navigate('/transactions?new=1')}
                  >
                    {step.label}
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
                {t('dash.evolucion-del-patrimonio')}
              </h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('dash.ultimos-6-meses-en')} {base}
              </p>
            </div>
            <Badge tone={stats.worthDelta >= 0 ? 'success' : 'danger'}>
              {stats.worthDelta >= 0 ? '+' : ''}
              {formatMoney(stats.worthDelta, base, { compact: true })} {t('dash.este-mes')}
            </Badge>
          </div>
          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.chartData} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="worthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.16)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  dy={6}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(value: number) => formatMoney(value, base, { compact: true, showSymbol: false })}
                />
                <RTooltip
                  cursor={{ stroke: '#6366f1', strokeDasharray: '4 4' }}
                  content={(props: any) => {
                    if (!props.active || !props.payload?.length) return null;
                    return (
                      <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-lg dark:border-white/10 dark:bg-[#111728]">
                        <p className="text-[11px] text-ink-500 dark:text-ink-400">{props.label}</p>
                        <p className="text-sm font-semibold text-ink-900 dark:text-white">
                          {formatMoney(props.payload[0].value, base)}
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="url(#worthFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('nav.budgets')}</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">{monthLabel(month)}</p>
            </div>
            <Link to="/budgets" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
              {t('dash.gestionar')}
            </Link>
          </div>
          {stats.currentBudgets.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 py-8 text-center dark:border-white/10">
              <PiggyBank className="h-6 w-6 text-ink-300 dark:text-ink-600" />
              <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">
                {t('dash.sin-presupuestos-este-mes')}
              </p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate('/budgets')}>
                {t('dash.crear-presupuesto')}
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {stats.currentBudgets.slice(0, 4).map(({ budget, spent, category, pct }) => (
                <div key={budget.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-ink-700 dark:text-ink-200">
                      {category && (
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-md"
                          style={{ backgroundColor: `${category.color}18`, color: category.color }}
                        >
                          <AppIcon name={category.icon} className="h-3 w-3" />
                        </span>
                      )}
                      {category?.name ?? t('common.category')}
                    </span>
                    <span className={cn('font-semibold', pct > 1 ? 'text-rose-500' : 'text-ink-500 dark:text-ink-400')}>
                      {formatPercent(Math.min(pct, 9.99), 0)}
                    </span>
                  </div>
                  <Progress
                    value={spent}
                    max={budget.limit}
                    size="sm"
                    color={pct > 1 ? '#e11d48' : pct > 0.8 ? '#f59e0b' : category?.color}
                  />
                  <p className="mt-1 text-[10px] text-ink-400">
                    {formatMoney(spent, base, { compact: true })} de {formatMoney(budget.limit, base, { compact: true })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader
            title={t('dash.ultimos-movimientos')}
            subtitle={data.transactions.length === 1
              ? t('tx.countTotalOne', { count: data.transactions.length })
              : t('tx.countTotalOther', { count: data.transactions.length })}
            action={
              <Link
                to="/transactions"
                className="flex items-center gap-0.5 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
              >
                {t('dash.ver-todos')} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
            className="pb-3"
          />
          {recent.length === 0 ? (
            <EmptyState
              icon="receipt"
              title={t('dash.todavia-no-hay-movimientos')}
              description={t('dash.anade-tu-primer-ingreso-o-gasto-y-veras-aqui-el')}
              action={
                <Button size="sm" onClick={() => navigate('/transactions?new=1')} icon={<Plus className="h-3.5 w-3.5" />}>
                  {t('dash.nuevo-movimiento')}
                </Button>
              }
            />
          ) : (
            <div className="mt-1">
              {recent.map((tx) => {
                const account = accountsMap.get(tx.accountId);
                const category = tx.categoryId
                  ? data.categories.find((c) => c.id === tx.categoryId)
                  : null;
                const isTransfer = tx.kind === 'transfer';
                const outgoing = isTransfer ? tx.transferDirection === 'out' : tx.kind === 'expense';
                const color = isTransfer ? '#6366f1' : category?.color ?? (tx.kind === 'income' ? '#10b981' : '#94a3b8');
                return (
                  <Link
                    key={tx.id}
                    to={`/transactions?edit=${tx.id}`}
                    className="flex items-center gap-3 border-t border-ink-100 px-5 py-2.5 transition hover:bg-ink-50/70 dark:border-white/[0.04] dark:hover:bg-white/[0.025]"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${color}18`, color }}
                    >
                      {isTransfer ? (
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      ) : (
                        <AppIcon name={category?.icon ?? 'shapes'} className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900 dark:text-ink-100">
                        {isTransfer
                          ? outgoing
                            ? t('tx.transferOut')
                            : t('tx.transferIn')
                          : tx.payee || category?.name || t('dash.sin-concepto')}
                      </p>
                      <p className="truncate text-[11px] text-ink-500 dark:text-ink-400">
                        {formatDateShort(tx.date)} · {account?.name}
                      </p>
                    </div>
                    <Amount
                      value={outgoing ? -tx.amount : tx.amount}
                      currency={account?.currency ?? base}
                      colored
                      className="shrink-0 text-sm font-semibold"
                    />
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('dash.proximos-recurrentes')}</h3>
              <Link to="/recurring" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                {t('dash.ver-todos')}
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-4 rounded-xl bg-ink-50 p-3 text-xs text-ink-500 dark:bg-white/[0.03] dark:text-ink-400">
                {t('dash.configura-suscripciones-o-nominas-para-automatiz')}
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {upcoming.map((rule) => (
                  <div key={rule.id} className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        rule.kind === 'income'
                          ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                          : 'bg-rose-100 text-rose-500 dark:bg-rose-500/10 dark:text-rose-300',
                      )}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-ink-800 dark:text-ink-100">{rule.name}</p>
                      <p className="text-[10px] text-ink-400">
                        {formatDateShort(rule.nextDate)} · {frequencyLabel(rule.frequency)}
                      </p>
                    </div>
                    <Amount
                      value={rule.kind === 'income' ? rule.amount : -rule.amount}
                      currency={accountsMap.get(rule.accountId)?.currency ?? base}
                      colored
                      className="text-xs font-semibold"
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('dash.metas-de-ahorro')}</h3>
              <Link to="/goals" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                {t('dash.ver-todas')}
              </Link>
            </div>
            {activeGoals.length === 0 ? (
              <p className="mt-4 rounded-xl bg-ink-50 p-3 text-xs text-ink-500 dark:bg-white/[0.03] dark:text-ink-400">
                {t('dash.define-un-objetivo-y-sigue-tu-progreso-mes-a-mes')}
              </p>
            ) : (
              <div className="mt-3 space-y-3.5">
                {activeGoals.map((goal) => {
                  const saved = goalProgress(goal, data.goalContributions);
                  const pct = goal.targetAmount > 0 ? saved / goal.targetAmount : 0;
                  return (
                    <div key={goal.id}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-ink-700 dark:text-ink-200">
                          <Target className="h-3.5 w-3.5" style={{ color: goal.color }} />
                          {goal.name}
                        </span>
                        <span className="font-semibold text-ink-500 dark:text-ink-400">
                          {formatPercent(pct, 0)}
                        </span>
                      </div>
                      <Progress value={saved} max={goal.targetAmount} size="sm" color={goal.color} />
                      <p className="mt-1 text-[10px] text-ink-400">
                        {formatMoney(saved, goal.currency, { compact: true })} de{' '}
                        {formatMoney(goal.targetAmount, goal.currency, { compact: true })}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {topAccounts.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('dash.tus-cuentas')}</h3>
            <Link to="/accounts" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
              {t('dash.ver-cuentas')}
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {topAccounts.map((account) => (
              <Link
                key={account.id}
                to="/accounts"
                className="card card-hover flex items-center gap-3 p-4"
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: account.color }}
                >
                  <AppIcon name={account.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink-900 dark:text-white">
                    {account.name}
                  </p>
                  <p className="text-sm font-bold text-ink-700 dark:text-ink-200">
                    {formatMoney(
                      accountBalanceInBase(account, data.transactions, data.exchangeRates, base, today),
                      base,
                      { compact: true },
                    )}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-ink-300" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {data.accounts.length === 0 && (
        <Card className="mt-4">
          <EmptyState
            icon="wallet"
            title={t('dash.empieza-creando-una-cuenta')}
            description={t('dash.cuentas-bancarias-efectivo-tarjetas-o-inversion')}
            action={
              <Button onClick={() => navigate('/accounts')} icon={<Plus className="h-4 w-4" />}>
                {t('dash.ir-a-cuentas')}
              </Button>
            }
          />
        </Card>
      )}
    </div>
  );
}
