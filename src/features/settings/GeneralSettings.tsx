import { useEffect, useState } from 'react';
import { Check, Globe2, Moon, Palette, Sun } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CURRENCIES } from '../../lib/currencies';
import { applyTheme } from '../../lib/theme';
import { APP_VERSION, type ThemeMode } from '../../types';
import { Card, Field, Select, cn } from '../../components/ui';
import { toast } from '../../store/useToast';

export function GeneralSettings() {
  const data = useAppStore((s) => s.data)!;
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [baseCurrency, setBaseCurrency] = useState(data.settings.baseCurrency);
  const [locale, setLocale] = useState(data.settings.locale);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(data.settings.weekStartsOn);
  const theme = data.settings.theme;

  useEffect(() => {
    setBaseCurrency(data.settings.baseCurrency);
    setLocale(data.settings.locale);
    setWeekStartsOn(data.settings.weekStartsOn);
  }, [data.settings.baseCurrency, data.settings.locale, data.settings.weekStartsOn]);

  const changeBase = (value: string) => {
    setBaseCurrency(value);
    updateSettings({ baseCurrency: value });
    toast.success('Moneda base actualizada', `Los informes se muestran ahora en ${value}.`);
  };

  const changeTheme = (value: ThemeMode) => {
    applyTheme(value);
    updateSettings({ theme: value });
  };

  const themes: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Claro', icon: <Sun className="h-4 w-4" /> },
    { value: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4" /> },
    { value: 'system', label: 'Sistema', icon: <Palette className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
          <Globe2 className="h-4 w-4 text-brand-500" /> Preferencias regionales
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Moneda base" hint="Se usa para consolidar cuentas, presupuestos e informes.">
            <Select value={baseCurrency} onChange={(e) => changeBase(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Formato regional">
            <Select
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value);
                updateSettings({ locale: e.target.value });
              }}
            >
              <option value="es-ES">Español (España)</option>
              <option value="es-MX">Español (México)</option>
              <option value="es-AR">Español (Argentina)</option>
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
            </Select>
          </Field>
          <Field label="La semana empieza en">
            <Select
              value={String(weekStartsOn)}
              onChange={(e) => {
                const value = Number(e.target.value) === 0 ? 0 : 1;
                setWeekStartsOn(value);
                updateSettings({ weekStartsOn: value });
              }}
            >
              <option value="1">Lunes</option>
              <option value="0">Domingo</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Tema</h3>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          Elige el aspecto de la aplicación. El modo sistema sigue la configuración del dispositivo.
        </p>
        <div className="mt-4 grid max-w-md grid-cols-3 gap-2">
          {themes.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => changeTheme(option.value)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-xl border px-3 py-4 text-xs font-semibold transition',
                theme === option.value
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/60 dark:bg-brand-500/10 dark:text-brand-200'
                  : 'border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-white/10 dark:text-ink-300 dark:hover:bg-white/5',
              )}
            >
              {option.icon}
              {option.label}
              {theme === option.value && <Check className="h-3 w-3" />}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Acerca de CountFirst</h3>
        <div className="mt-3 space-y-1.5 text-xs text-ink-500 dark:text-ink-400">
          <p>
            Versión <strong className="text-ink-700 dark:text-ink-200">{APP_VERSION}.0</strong> · Aplicación
            local-first
          </p>
          <p>
            Tus datos se guardan exclusivamente en el almacenamiento del navegador (IndexedDB). No
            hay servidores, cuentas ni analítica.
          </p>
          <p>
            Guarda copias de seguridad periódicas desde <strong>Datos</strong> para no perder tu
            información si borras los datos del navegador.
          </p>
        </div>
      </Card>
    </div>
  );
}
