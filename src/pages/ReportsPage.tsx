import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, PieChart as PieIcon, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  monthlyCashflowSeries,
  netWorthSeries,
  savingsRate,
  spendingByCategory,
  topPayees,
  totalsForRange,
  incomeByCategory,
} from '../lib/finance';
import { formatMoney, formatPercent } from '../lib/money';
import {
  currentMonthKey,
  monthEndISO,
  monthKeyFromISO,
  monthShortLabel,
  monthStartISO,
  shiftMonthKey,
  todayISO,
  formatDate,
} from '../lib/dates';
import { AppIcon } from '../lib/icons';
import { downloadFile, transactionsToCsv } from '../lib/csv';
import {
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Progress,
  Segmented,
  cn,
} from '../components/ui';
import { toast } from '../store/useToast';
import { t } from '../i18n';


type Preset = 'month' | '3m' | '6m' | '12m' | 'year' | 'custom';

const PRESETS: { value: Preset; labelKey: string }[] = [
  { value: 'month', labelKey: 'reports.este-mes' },
  { value: '3m', labelKey: 'reports.3-meses' },
  { value: '6m', labelKey: 'reports.6-meses' },
  { value: '12m', labelKey: 'reports.12-meses' },
  { value: 'year', labelKey: 'reports.este-ano' },
  { value: 'custom', labelKey: 'common.custom' },
];

function ChartTooltip(props: any) {
  if (!props.active || !props.payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-lg dark:border-white/10 dark:bg-[#111728]">
      <p className="text-[11px] text-ink-500 dark:text-ink-400">{props.label}</p>
      {props.payload.map((entry: any) => (
        <p key={entry.dataKey ?? entry.name} className="text-xs font-semibold text-ink-800 dark:text-ink-100">
          {entry.name}: {formatMoney(Number(entry.value), props.currency ?? 'EUR')}
        </p>
      ))}
    </div>
  );
}

export function ReportsPage() {
  const data = useAppStore((s) => s.data)!;
  const base = data.settings.baseCurrency;
  const [preset, setPreset] = useState<Preset>('6m');
  const [customStart, setCustomStart] = useState(`${currentMonthKey()}-01`);
  const [customEnd, setCustomEnd] = useState(todayISO());

  const range = useMemo(() => {
    const cm = currentMonthKey();
    switch (preset) {
      case 'month':
        return { start: monthStartISO(cm), end: monthEndISO(cm) };
      case '3m':
        return { start: monthStartISO(shiftMonthKey(cm, -2)), end: monthEndISO(cm) };
      case '6m':
        return { start: monthStartISO(shiftMonthKey(cm, -5)), end: monthEndISO(cm) };
      case '12m':
        return { start: monthStartISO(shiftMonthKey(cm, -11)), end: monthEndISO(cm) };
      case 'year':
        return { start: `${cm.slice(0, 4)}-01-01`, end: todayISO() };
      case 'custom':
        return customStart <= customEnd
          ? { start: customStart, end: customEnd }
          : { start: customEnd, end: customStart };
    }
  }, [preset, customStart, customEnd]);

  const months = useMemo(() => {
    const result: string[] = [];
    let cursor = monthKeyFromISO(range.start);
    const last = monthKeyFromISO(range.end);
    let guard = 0;
    while (cursor <= last && guard < 240) {
      result.push(cursor);
      cursor = shiftMonthKey(cursor, 1);
      guard += 1;
    }
    return result;
  }, [range]);

  const filtered = useMemo(
    () => data.transactions.filter((tx) => tx.date >= range.start && tx.date <= range.end),
    [data.transactions, range],
  );

  const totals = useMemo(
    () =>
      totalsForRange(
        data.transactions,
        data.accounts,
        data.exchangeRates,
        base,
        range.start,
        range.end,
      ),
    [data.transactions, data.accounts, data.exchangeRates, base, range],
  );

  const cashflow = useMemo(
    () =>
      monthlyCashflowSeries(
        data.transactions,
        data.accounts,
        data.exchangeRates,
        base,
        months,
      ).map((point) => ({
        label: monthShortLabel(point.month),
        Ingresos: Math.round(point.income * 100) / 100,
        Gastos: Math.round(point.expense * 100) / 100,
        Balance: Math.round(point.net * 100) / 100,
      })),
    [data.transactions, data.accounts, data.exchangeRates, base, months],
  );

  const worth = useMemo(
    () =>
      netWorthSeries(data.accounts, data.transactions, data.exchangeRates, base, months).map(
        (point) => ({
          label: monthShortLabel(point.month),
          value: Math.round(point.value * 100) / 100,
        }),
      ),
    [data.accounts, data.transactions, data.exchangeRates, base, months],
  );

  const expenseCategories = useMemo(() => {
    const map = spendingByCategory(
      filtered,
      data.accounts,
      data.exchangeRates,
      base,
      range.start,
      range.end,
    );
    const total = [...map.values()].reduce((sum, v) => sum + v, 0);
    return [...map.entries()]
      .map(([categoryId, totalAmount]) => {
        const category = data.categories.find((c) => c.id === categoryId);
        return {
          categoryId,
          name: category?.name ?? t('recurringPage.sin-categoria'),
          color: category?.color ?? '#94a3b8',
          icon: category?.icon ?? 'shapes',
          amount: totalAmount,
          pct: total > 0 ? totalAmount / total : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [filtered, data.accounts, data.exchangeRates, base, data.categories, range]);

  const incomeCategories = useMemo(() => {
    const map = incomeByCategory(
      filtered,
      data.accounts,
      data.exchangeRates,
      base,
      range.start,
      range.end,
    );
    const total = [...map.values()].reduce((sum, v) => sum + v, 0);
    return [...map.entries()]
      .map(([categoryId, totalAmount]) => {
        const category = data.categories.find((c) => c.id === categoryId);
        return {
          categoryId,
          name: category?.name ?? t('recurringPage.sin-categoria'),
          color: category?.color ?? '#94a3b8',
          icon: category?.icon ?? 'shapes',
          amount: totalAmount,
          pct: total > 0 ? totalAmount / total : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [filtered, data.accounts, data.exchangeRates, base, data.categories, range]);

  const payees = useMemo(
    () =>
      topPayees(
        data.transactions,
        data.accounts,
        data.exchangeRates,
        base,
        range.start,
        range.end,
        8,
      ),
    [data.transactions, data.accounts, data.exchangeRates, base, range],
  );

  const rate = savingsRate(totals);
  const avgMonth = months.length > 0 ? totals.expense / months.length : 0;

  const exportCsv = () => {
    const csv = transactionsToCsv(filtered, data.accounts, data.categories, data.tags);
    downloadFile(`countfirst-${range.start}-${range.end}.csv`, csv, 'text/csv;charset=utf-8');
    toast.success(t('reports.informe-exportado'), t('reports.se-ha-descargado-el-csv-de-movimientos-del-perio'));
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.reports')}
        subtitle={t('reports.analiza-tu-flujo-de-caja-categorias-y-evolucion')}
        actions={
          <Button
            variant="outline"
            onClick={exportCsv}
            icon={<Download className="h-4 w-4" />}
            disabled={filtered.length === 0}
          >
            {t('reports.exportar-csv')}
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="overflow-x-auto pb-1">
            <Segmented value={preset} onChange={setPreset} options={PRESETS.map((preset) => ({ value: preset.value, label: t(preset.labelKey) }))} size="sm" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
            {preset === 'custom' ? (
              <>
                <Input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 w-auto py-1 text-xs"
                />
                <span>→</span>
                <Input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 w-auto py-1 text-xs"
                />
              </>
            ) : (
              <span>
                {formatDate(range.start)} — {formatDate(range.end)}
              </span>
            )}
            <span className="rounded-full bg-ink-100 px-2 py-0.5 font-medium dark:bg-white/[0.06]">
              {filtered.length === 1
                ? t('tx.countOne', { count: filtered.length })
                : t('tx.countOther', { count: filtered.length })}
            </span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('common.income')}
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(totals.income, base)}
          </p>
          <TrendingUp className="mt-2 h-4 w-4 text-emerald-500" />
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('common.expense')}
          </p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {formatMoney(totals.expense, base)}
          </p>
          <TrendingDown className="mt-2 h-4 w-4 text-rose-500" />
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
          <Wallet className="mt-2 h-4 w-4 text-brand-500" />
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            {t('reports.tasa-de-ahorro')}
          </p>
          <p
            className={cn(
              'mt-1 text-xl font-bold',
              rate >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : rate >= 0 ? 'text-ink-900 dark:text-white' : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {formatPercent(rate, 0)}
          </p>
          <p className="mt-2 text-[11px] text-ink-400">
            {t('reports.gasto-medio')} {formatMoney(avgMonth, base, { compact: true })}{t('common.perMonth')}
          </p>
        </Card>
      </div>

      {filtered.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon="bar-chart-3"
            title={t('reports.no-hay-datos-en-este-periodo')}
            description={t('reports.registra-movimientos-o-elige-otro-rango-de-fecha')}
          />
        </Card>
      ) : (
        <>
          <Card className="mt-4 p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('reports.flujo-de-caja')}</h3>
                <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                  {t('reports.ingresos-gastos-y-balance-por-mes')}
                </p>
              </div>
            </div>
            <div className="mt-4 h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashflow} barGap={4} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.16)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={6} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v: number) => formatMoney(v, base, { compact: true, showSymbol: false })}
                  />
                  <RTooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip currency={base} />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Ingresos" name={t('common.income')} fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={38} />
                  <Bar dataKey="Gastos" name={t('common.expense')} fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('reports.gastos-por-categoria')}</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {formatMoney(totals.expense, base)} {t('reports.en-el-periodo')}
              </p>
              {expenseCategories.length === 0 ? (
                <p className="mt-6 text-center text-xs text-ink-500">{t('reports.sin-gastos-en-este-periodo')}</p>
              ) : (
                <div className="mt-3 grid items-center gap-4 sm:grid-cols-[200px_1fr]">
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expenseCategories.slice(0, 8)}
                          dataKey="amount"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={2}
                          strokeWidth={0}
                        >
                          {expenseCategories.slice(0, 8).map((entry) => (
                            <Cell key={entry.categoryId} fill={entry.color} />
                          ))}
                        </Pie>
                        <RTooltip content={<ChartTooltip currency={base} />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5">
                    {expenseCategories.slice(0, 7).map((entry) => (
                      <div key={entry.categoryId}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="flex min-w-0 items-center gap-1.5 font-medium text-ink-700 dark:text-ink-200">
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md"
                              style={{ backgroundColor: `${entry.color}18`, color: entry.color }}
                            >
                              <AppIcon name={entry.icon} className="h-3 w-3" />
                            </span>
                            <span className="truncate">{entry.name}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-ink-600 dark:text-ink-300">
                            {formatPercent(entry.pct, 0)}
                          </span>
                        </div>
                        <Progress value={entry.amount} max={expenseCategories[0].amount} size="sm" color={entry.color} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('reports.evolucion-del-patrimonio')}</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('reports.valor-de-todas-tus-cuentas-al-cierre-de-cada-mes')}
              </p>
              <div className="mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={worth} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.16)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={6} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={58}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(v: number) => formatMoney(v, base, { compact: true, showSymbol: false })}
                    />
                    <RTooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip currency={base} />} />
                    <Bar dataKey="value" name={t('reports.worth')} fill="#6366f1" radius={[5, 5, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('reports.detalle-de-gastos')}</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 text-left text-[11px] uppercase tracking-wide text-ink-400 dark:border-white/[0.05]">
                      <th className="pb-2 font-semibold">{t('common.category')}</th>
                      <th className="pb-2 text-right font-semibold">{t('common.amount')}</th>
                      <th className="pb-2 text-right font-semibold">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenseCategories.map((entry) => (
                      <tr key={entry.categoryId} className="border-b border-ink-50 last:border-0 dark:border-white/[0.03]">
                        <td className="py-2">
                          <span className="flex items-center gap-2 text-xs font-medium text-ink-700 dark:text-ink-200">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: entry.color }}
                            />
                            {entry.name}
                          </span>
                        </td>
                        <td className="py-2 text-right text-xs font-semibold text-ink-800 dark:text-ink-100">
                          {formatMoney(entry.amount, base)}
                        </td>
                        <td className="py-2 text-right text-xs text-ink-500 dark:text-ink-400">
                          {formatPercent(entry.pct, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('reports.ingresos-por-categoria')}</h3>
                <div className="mt-3 space-y-2">
                  {incomeCategories.length === 0 ? (
                    <p className="text-xs text-ink-500">{t('reports.sin-ingresos-en-este-periodo')}</p>
                  ) : (
                    incomeCategories.map((entry) => (
                      <div key={entry.categoryId} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-ink-700 dark:text-ink-200">
                          <span
                            className="flex h-6 w-6 items-center justify-center rounded-md"
                            style={{ backgroundColor: `${entry.color}18`, color: entry.color }}
                          >
                            <AppIcon name={entry.icon} className="h-3.5 w-3.5" />
                          </span>
                          {entry.name}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatMoney(entry.amount, base)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
                  <PieIcon className="h-4 w-4 text-brand-500" /> {t('reports.principales-beneficiarios')}
                </h3>
                <div className="mt-3 space-y-2">
                  {payees.length === 0 ? (
                    <p className="text-xs text-ink-500">{t('reports.anade-beneficiarios-a-tus-gastos-para-verlos-aqu')}</p>
                  ) : (
                    payees.map((entry) => (
                      <div key={entry.payee} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-medium text-ink-700 dark:text-ink-200">
                          {entry.payee}
                        </span>
                        <span className="shrink-0 font-semibold text-ink-800 dark:text-ink-100">
                          {formatMoney(entry.total, base, { compact: true })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
