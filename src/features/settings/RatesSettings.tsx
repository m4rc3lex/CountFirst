import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { newId } from '../../lib/id';
import { rateBetween, parseAmount, formatNumber } from '../../lib/money';
import { CURRENCIES } from '../../lib/currencies';
import { formatDateMedium, todayISO } from '../../lib/dates';
import { Badge, Button, Card, Field, Input, Select } from '../../components/ui';
import { toast } from '../../store/useToast';
import { t } from '../../i18n';


export function RatesSettings() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const base = data.settings.baseCurrency;

  const usedCurrencies = useMemo(() => {
    const set = new Set<string>([base]);
    for (const a of data.accounts) set.add(a.currency);
    for (const g of data.goals) set.add(g.currency);
    for (const d of data.debts) set.add(d.currency);
    for (const r of data.exchangeRates) {
      set.add(r.from);
      set.add(r.to);
    }
    return [...set].filter((code) => code !== base).sort();
  }, [base, data.accounts, data.goals, data.debts, data.exchangeRates]);

  const missing = useMemo(
    () =>
      usedCurrencies.filter(
        (code) => rateBetween(code, base, data.exchangeRates, base) === null,
      ),
    [usedCurrencies, base, data.exchangeRates],
  );

  const [date, setDate] = useState(todayISO());
  const [from, setFrom] = useState(usedCurrencies[0] ?? 'USD');
  const [to, setTo] = useState(base);
  const [rate, setRate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!usedCurrencies.includes(from)) setFrom(usedCurrencies[0] ?? 'USD');
  }, [usedCurrencies, from]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseAmount(rate);
    if (from === to) {
      setError(t('rates.las-monedas-deben-ser-distintas'));
      return;
    }
    if (value === null || value <= 0) {
      setError(t('rates.la-tasa-debe-ser-mayor-que-cero'));
      return;
    }
    mutate((draft) => {
      const existing = draft.exchangeRates.find(
        (r) => r.from === from && r.to === to && r.date === date,
      );
      if (existing) {
        existing.rate = value;
        existing.note = t('rates.updatedNote');
      } else {
        draft.exchangeRates.push({
          id: newId(),
          date,
          from,
          to,
          rate: value,
        });
      }
    });
    toast.success(t('rates.tasa-guardada'));
    setRate('');
    setError(null);
  };

  const rates = [...data.exchangeRates].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <ArrowLeftRight className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('general.baseCurrency')}</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('rates.todos-los-informes-consolidan-los-importes-en')} <strong>{base}</strong>{t('rates.cada-cuenta-mantiene-su-propia-moneda')}
            </p>
          </div>
        </div>

        {missing.length > 0 ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {t('rates.faltan-tasas-para-convertir')} <strong>{missing.join(', ')}</strong> a {base}{t('rates.los-importes-se-mostraran-sin-convertir-1-1-hast')}
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            {t('rates.todas-las-monedas-en-uso-tienen-una-tasa-de-conv')} {base}.
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {usedCurrencies.length === 0 ? (
            <Badge tone="neutral">{t('rates.solo-se-usa')} {base}</Badge>
          ) : (
            usedCurrencies.map((code) => {
              const ok = rateBetween(code, base, data.exchangeRates, base) !== null;
              return (
                <Badge key={code} tone={ok ? 'success' : 'danger'}>
                  {code} {ok ? '✓' : t('rates.sin-tasa')}
                </Badge>
              );
            })
          )}
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('rates.anadir-tasa-de-cambio')}</h3>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          {t('rates.se-usa-la-tasa-mas-reciente-anterior-a-la-fecha')}
        </p>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={t('common.date')}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={t('rates.desde')}>
            <Select value={from} onChange={(e) => setFrom(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('rates.hacia')}>
            <Select value={to} onChange={(e) => setTo(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('rates.tasa')} hint={from !== to ? `1 ${from} = ? ${to}` : undefined}>
            <Input
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="0,0000"
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" className="w-full" icon={<Plus className="h-4 w-4" />}>
              {t('common.save')}
            </Button>
          </div>
        </form>
        {error && (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3 dark:border-white/[0.06]">
          <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('rates.tasas-registradas')}</h3>
          <span className="text-xs text-ink-500">{rates.length}</span>
        </div>
        {rates.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-500">{t('rates.no-hay-tasas-registradas')}</p>
        ) : (
          rates.map((rateRow) => (
            <div
              key={rateRow.id}
              className="flex items-center gap-3 border-b border-ink-100 px-4 py-2.5 last:border-0 dark:border-white/[0.04]"
            >
              <span className="w-24 shrink-0 text-xs text-ink-500 dark:text-ink-400">
                {formatDateMedium(rateRow.date)}
              </span>
              <span className="flex-1 text-xs font-medium text-ink-800 dark:text-ink-100">
                1 {rateRow.from} = {formatNumber(rateRow.rate, 6)} {rateRow.to}
              </span>
              <button
                type="button"
                onClick={() =>
                  mutate((draft) => {
                    draft.exchangeRates = draft.exchangeRates.filter((r) => r.id !== rateRow.id);
                  })
                }
                className="rounded p-1.5 text-ink-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                aria-label={t('rates.eliminar-tasa')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
