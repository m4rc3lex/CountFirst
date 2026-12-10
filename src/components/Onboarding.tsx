import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CloudOff,
  PieChart,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CURRENCIES, currencyName } from '../lib/currencies';
import { ACCOUNT_TYPES, type AccountType } from '../types';
import { newId } from '../lib/id';
import { parseAmount, toAmountInput } from '../lib/money';
import { AppIcon } from '../lib/icons';
import { Button, Card, Field, IconPicker, Input, Select, ColorPicker, cn } from './ui';
import { RestoreBackupDialog } from './RestoreBackupDialog';
import { toast } from '../store/useToast';
import { applyTheme } from '../lib/theme';
import { useI18n } from '../i18n/useI18n';
import { LANGUAGES, localeForLanguage, type Language } from '../i18n/config';

const FEATURES = [
  { icon: Wallet, titleKey: 'onboarding.cuentas-y-transferencias', textKey: 'onboarding.bancos-efectivo-tarjetas-e-inversion' },
  { icon: PieChart, titleKey: 'onboarding.presupuestos-y-graficas', textKey: 'onboarding.controla-tus-gastos-con-informes-claros' },
  { icon: CloudOff, titleKey: 'onboarding.todo-local', textKey: 'onboarding.sin-cuentas-sin-nube-y-sin-telemetria' },
  { icon: ShieldCheck, titleKey: 'onboarding.cifrado-opcional', textKey: 'onboarding.protege-tus-datos-con-una-contrasena' },
];

export function Onboarding() {
  const data = useAppStore((s) => s.data);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const mutate = useAppStore((s) => s.mutate);
  const { t, language } = useI18n();
  const [step, setStep] = useState(0);
  const [baseCurrency, setBaseCurrency] = useState(data?.settings.baseCurrency ?? 'EUR');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(data?.settings.theme ?? 'system');
  const [name, setName] = useState(() => t('onboarding.defaultAccountName'));
  const [type, setType] = useState<AccountType>('bank');
  const [currency, setCurrency] = useState(baseCurrency);
  const [initial, setInitial] = useState('0');
  const [color, setColor] = useState('#6366f1');
  const [icon, setIcon] = useState('landmark');
  const [restoreOpen, setRestoreOpen] = useState(false);

  const finish = (createAccount: boolean) => {
    updateSettings({ onboarded: true, baseCurrency, theme });
    applyTheme(theme);
    if (createAccount) {
      const amount = parseAmount(initial) ?? 0;
      mutate((draft) => {
        draft.accounts.push({
          id: newId(),
          name: name.trim() || t('onboarding.defaultAccountName'),
          type,
          currency,
          initialBalance: amount,
          color,
          icon,
          archived: false,
          createdAt: new Date().toISOString(),
        });
      });
      toast.success(t('onboarding.todo-listo'), t('onboarding.tu-primera-cuenta-se-ha-creado'));
    } else {
      toast.success(t('onboarding.bienvenido-a-countfirst'), t('onboarding.puedes-crear-tu-primera-cuenta-cuando-quieras'));
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#070a14] lg:flex-row">
      <div className="relative hidden overflow-hidden lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-brand-600/30 blur-[130px]" />
          <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-emerald-500/20 blur-[130px]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.18),transparent_45%)]" />
        </div>
        <div className="relative">
          <div className="flex items-center gap-3">
            <img src="./favicon.svg" alt="" className="h-11 w-11 rounded-xl shadow-xl" />
            <div>
              <p className="text-lg font-bold text-white">
                Count<span className="text-brand-300">First</span>
              </p>
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-400">{t('app.tagline')}</p>
            </div>
          </div>
          <h1 className="mt-16 max-w-md text-4xl font-bold leading-tight text-white text-balance">
            {t('onboarding.toma-el-control-de-tu-dinero-sin-renunciar-a-tu')}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-300">
            {t('onboarding.un-gestor-de-finanzas-completo-que-funciona-inte')}
          </p>

          <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
            {FEATURES.map((feature) => (
              <div key={feature.titleKey} className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-3.5">
                <feature.icon className="h-4.5 w-4.5 text-brand-300" style={{ height: 18, width: 18 }} />
                <p className="mt-2 text-xs font-semibold text-white">{t(feature.titleKey)}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-ink-400">{t(feature.textKey)}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-[11px] text-ink-500">
          {t('onboarding.countfirst-v1-0-tus-datos-nunca-salen-de-este-di')}
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-[#0a0e1c] p-5 sm:p-10 lg:bg-white/[0.02]">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img src="./favicon.svg" alt="" className="h-10 w-10 rounded-xl" />
            <p className="text-lg font-bold text-white">
              Count<span className="text-brand-300">First</span>
            </p>
          </div>

          <div className="mb-6 flex items-center gap-2">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  index <= step ? 'bg-brand-500' : 'bg-white/10',
                )}
              />
            ))}
          </div>

          {step === 0 && (
            <div className="animate-fade-in">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-[11px] font-semibold text-brand-300">
                <Sparkles className="h-3 w-3" /> {t('onboarding.empieza-en-menos-de-un-minuto')}
              </div>
              <h2 className="text-2xl font-bold text-white">{t('onboarding.bienvenido-a-countfirst-2')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                {t('onboarding.configura-lo-esencial-y-empieza-a-registrar-movi')}
              </p>

              <div className="mt-6 space-y-3">
                <Field label={t('common.language')}>
                  <Select
                    value={language}
                    onChange={(e) => {
                      const value = e.target.value as Language;
                      updateSettings({ language: value, locale: localeForLanguage(value) });
                    }}
                  >
                    {LANGUAGES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('general.baseCurrency')}>
                  <Select value={baseCurrency} onChange={(e) => setBaseCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {currencyName(c.code)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('common.theme')}>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'dark', 'system'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setTheme(option)}
                        className={cn(
                          'rounded-xl border px-3 py-2.5 text-xs font-semibold transition',
                          theme === option
                            ? 'border-brand-500 bg-brand-500/10 text-white'
                            : 'border-white/10 text-ink-300 hover:bg-white/5',
                        )}
                      >
                        {option === 'light' ? t('common.light') : option === 'dark' ? t('common.dark') : t('common.system')}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>

              <Button className="mt-6 w-full" size="lg" onClick={() => setStep(1)} icon={<ArrowRight className="h-4 w-4" />}>
                {t('common.continue')}
              </Button>
              <p className="mt-3 text-center text-[11px] text-ink-500">
                {t('onboarding.la-moneda-base-se-usa-para-consolidar-tus-inform')}
              </p>
              <button
                type="button"
                onClick={() => setRestoreOpen(true)}
                className="mt-4 w-full text-center text-xs text-ink-400 underline-offset-4 hover:text-white hover:underline"
              >
                {t('onboarding.ya-usabas-countfirst-restaurar-copia-de-segurida')}
              </button>
            </div>
          )}

          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-2xl font-bold text-white">{t('onboarding.tu-primera-cuenta')}</h2>
              <p className="mt-2 text-sm text-ink-300">
                {t('onboarding.crea-la-cuenta-desde-la-que-quieres-empezar-pued')}
              </p>

              <div className="mt-5 space-y-4">
                <Field label={t('common.name')} required>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('onboarding.defaultAccountName')}
                    className="border-white/10 bg-white/[0.05] text-white placeholder:text-ink-500"
                  />
                </Field>
                <Field label={t('common.type')}>
                  <Select
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="border-white/10 bg-white/[0.05] text-white"
                  >
                    {ACCOUNT_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('common.currency')}>
                    <Select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="border-white/10 bg-white/[0.05] text-white"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t('onboarding.saldo-inicial')} hint={t('onboarding.puede-ser-negativo')}>
                    <Input
                      inputMode="decimal"
                      value={initial}
                      onChange={(e) => setInitial(e.target.value)}
                      className="border-white/10 bg-white/[0.05] text-white"
                    />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('common.color')}>
                    <ColorPicker value={color} onChange={setColor} />
                  </Field>
                  <Field label={t('common.icon')}>
                    <IconPicker value={icon} onChange={setIcon} />
                  </Field>
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="ghost" onClick={() => setStep(0)} icon={<ArrowLeft className="h-4 w-4" />} className="text-ink-300 hover:bg-white/10 hover:text-white">
                  {t('common.back')}
                </Button>
                <Button className="flex-1" size="lg" onClick={() => setStep(2)} icon={<ArrowRight className="h-4 w-4" />}>
                  {t('common.continue')}
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-3 w-full text-center text-xs text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline"
              >
                {t('onboarding.omitir-por-ahora')}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">{t('onboarding.todo-preparado')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                {t('onboarding.tu-moneda-base-sera')} <strong className="text-white">{baseCurrency}</strong>
                {name.trim() ? (
                  <>
                    {' '}
                    {t('onboarding.y-tu-primera-cuenta')} <strong className="text-white">{name}</strong> ({currency}).
                  </>
                ) : null}
              </p>
              <Card className="mt-5 space-y-2 border-white/[0.08] bg-white/[0.04] p-4">
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  {t('onboarding.sin-registros-ni-conexiones-todo-se-guarda-en-es')}
                </p>
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <CloudOff className="h-4 w-4 text-brand-300" />
                  {t('onboarding.activa-la-copia-automatica-en-disco-desde-ajuste')}
                </p>
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  {t('onboarding.puedes-activar-el-cifrado-con-contrasena-en-ajus')}
                </p>
              </Card>

              <Button className="mt-6 w-full" size="lg" onClick={() => finish(true)} icon={<Sparkles className="h-4 w-4" />}>
                {t('onboarding.entrar-en-countfirst')}
              </Button>
              <div className="mt-3 flex gap-2">
                <Button variant="ghost" className="flex-1 text-ink-300 hover:bg-white/10 hover:text-white" onClick={() => setStep(1)} icon={<ArrowLeft className="h-4 w-4" />}>
                  {t('common.back')}
                </Button>
                <Button variant="outline" className="flex-1 border-white/10 text-ink-300 hover:bg-white/5" onClick={() => finish(false)}>
                  {t('onboarding.empezar-sin-cuenta')}
                </Button>
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-500">
                {t('onboarding.saldo-inicial-2')} {toAmountInput(parseAmount(initial) ?? 0)} {currency}
              </p>
            </div>
          )}
        </div>
      </div>

      <RestoreBackupDialog open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  );
}
