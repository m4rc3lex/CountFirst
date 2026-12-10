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
  { icon: Wallet, title: 'Cuentas y transferencias', text: 'Bancos, efectivo, tarjetas e inversión.' },
  { icon: PieChart, title: 'Presupuestos y gráficas', text: 'Controla tus gastos con informes claros.' },
  { icon: CloudOff, title: 'Todo local', text: 'Sin cuentas, sin nube y sin telemetría.' },
  { icon: ShieldCheck, title: 'Cifrado opcional', text: 'Protege tus datos con una contraseña.' },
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
      toast.success('¡Todo listo!', 'Tu primera cuenta se ha creado.');
    } else {
      toast.success('¡Bienvenido a CountFirst!', 'Puedes crear tu primera cuenta cuando quieras.');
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
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-400">Finanzas locales</p>
            </div>
          </div>
          <h1 className="mt-16 max-w-md text-4xl font-bold leading-tight text-white text-balance">
            Toma el control de tu dinero, sin renunciar a tu privacidad.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-300">
            Un gestor de finanzas completo que funciona íntegramente en tu navegador. Sin registros,
            sin servidores y sin sorpresas.
          </p>

          <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-3.5">
                <feature.icon className="h-4.5 w-4.5 text-brand-300" style={{ height: 18, width: 18 }} />
                <p className="mt-2 text-xs font-semibold text-white">{feature.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-ink-400">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-[11px] text-ink-500">
          CountFirst v1.0 — Tus datos nunca salen de este dispositivo.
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
                <Sparkles className="h-3 w-3" /> Empieza en menos de un minuto
              </div>
              <h2 className="text-2xl font-bold text-white">Bienvenido a CountFirst</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                Configura lo esencial y empieza a registrar movimientos. Podrás cambiar todo esto
                más tarde desde Ajustes.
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
                <Field label="Moneda base">
                  <Select value={baseCurrency} onChange={(e) => setBaseCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {currencyName(c.code)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Tema">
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
                        {option === 'light' ? 'Claro' : option === 'dark' ? 'Oscuro' : 'Sistema'}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>

              <Button className="mt-6 w-full" size="lg" onClick={() => setStep(1)} icon={<ArrowRight className="h-4 w-4" />}>
                Continuar
              </Button>
              <p className="mt-3 text-center text-[11px] text-ink-500">
                La moneda base se usa para consolidar tus informes. Cada cuenta puede tener su propia
                moneda.
              </p>
              <button
                type="button"
                onClick={() => setRestoreOpen(true)}
                className="mt-4 w-full text-center text-xs text-ink-400 underline-offset-4 hover:text-white hover:underline"
              >
                ¿Ya usabas CountFirst? Restaurar copia de seguridad
              </button>
            </div>
          )}

          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-2xl font-bold text-white">Tu primera cuenta</h2>
              <p className="mt-2 text-sm text-ink-300">
                Crea la cuenta desde la que quieres empezar. Puedes añadir más después.
              </p>

              <div className="mt-5 space-y-4">
                <Field label="Nombre" required>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Cuenta principal"
                    className="border-white/10 bg-white/[0.05] text-white placeholder:text-ink-500"
                  />
                </Field>
                <Field label="Tipo">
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
                  <Field label="Moneda">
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
                  <Field label="Saldo inicial" hint="Puede ser negativo">
                    <Input
                      inputMode="decimal"
                      value={initial}
                      onChange={(e) => setInitial(e.target.value)}
                      className="border-white/10 bg-white/[0.05] text-white"
                    />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Color">
                    <ColorPicker value={color} onChange={setColor} />
                  </Field>
                  <Field label="Icono">
                    <IconPicker value={icon} onChange={setIcon} />
                  </Field>
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="ghost" onClick={() => setStep(0)} icon={<ArrowLeft className="h-4 w-4" />} className="text-ink-300 hover:bg-white/10 hover:text-white">
                  Atrás
                </Button>
                <Button className="flex-1" size="lg" onClick={() => setStep(2)} icon={<ArrowRight className="h-4 w-4" />}>
                  Continuar
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-3 w-full text-center text-xs text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline"
              >
                Omitir por ahora
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">Todo preparado</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                Tu moneda base será <strong className="text-white">{baseCurrency}</strong>
                {name.trim() ? (
                  <>
                    {' '}
                    y tu primera cuenta <strong className="text-white">{name}</strong> ({currency}).
                  </>
                ) : null}
              </p>
              <Card className="mt-5 space-y-2 border-white/[0.08] bg-white/[0.04] p-4">
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Sin registros ni conexiones: todo se guarda en este navegador.
                </p>
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <CloudOff className="h-4 w-4 text-brand-300" />
                  Activa la copia automática en disco desde Ajustes → Datos.
                </p>
                <p className="flex items-center gap-2 text-xs text-ink-300">
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  Puedes activar el cifrado con contraseña en Ajustes → Seguridad.
                </p>
              </Card>

              <Button className="mt-6 w-full" size="lg" onClick={() => finish(true)} icon={<Sparkles className="h-4 w-4" />}>
                Entrar en CountFirst
              </Button>
              <div className="mt-3 flex gap-2">
                <Button variant="ghost" className="flex-1 text-ink-300 hover:bg-white/10 hover:text-white" onClick={() => setStep(1)} icon={<ArrowLeft className="h-4 w-4" />}>
                  Atrás
                </Button>
                <Button variant="outline" className="flex-1 border-white/10 text-ink-300 hover:bg-white/5" onClick={() => finish(false)}>
                  Empezar sin cuenta
                </Button>
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-500">
                Saldo inicial: {toAmountInput(parseAmount(initial) ?? 0)} {currency}
              </p>
            </div>
          )}
        </div>
      </div>

      <RestoreBackupDialog open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  );
}
