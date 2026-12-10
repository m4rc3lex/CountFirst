import { useEffect, useState } from 'react';
import { Check, Globe2, Languages, Moon, Palette, Sun } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CURRENCIES, currencyName } from '../../lib/currencies';
import { applyTheme } from '../../lib/theme';
import { APP_VERSION, type ThemeMode } from '../../types';
import { Card, Field, Select, cn } from '../../components/ui';
import { toast } from '../../store/useToast';
import { useI18n } from '../../i18n/useI18n';
import {
  LANGUAGES,
  REGIONAL_LOCALES,
  localeForLanguage,
  type Language,
} from '../../i18n/config';
import { setActiveLanguage, translate } from '../../i18n';

export function GeneralSettings() {
  const data = useAppStore((s) => s.data)!;
  const updateSettings = useAppStore((s) => s.updateSettings);
  const { t } = useI18n();
  const [baseCurrency, setBaseCurrency] = useState(data.settings.baseCurrency);
  const [locale, setLocale] = useState(data.settings.locale);
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(data.settings.weekStartsOn);
  const theme = data.settings.theme;
  const language = data.settings.language;

  useEffect(() => {
    setBaseCurrency(data.settings.baseCurrency);
    setLocale(data.settings.locale);
    setWeekStartsOn(data.settings.weekStartsOn);
  }, [data.settings.baseCurrency, data.settings.locale, data.settings.weekStartsOn]);

  const changeBase = (value: string) => {
    setBaseCurrency(value);
    updateSettings({ baseCurrency: value });
    toast.success(
      t('general.currencyUpdated'),
      t('general.currencyUpdatedDetail', { currency: value }),
    );
  };

  const changeLanguage = (value: Language) => {
    const nextLocale = localeForLanguage(value);
    setLocale(nextLocale);
    setActiveLanguage(value);
    updateSettings({ language: value, locale: nextLocale });
    const name = LANGUAGES.find((item) => item.code === value)?.name ?? value;
    toast.success(
      translate(value, 'general.languageUpdated'),
      translate(value, 'general.languageUpdatedDetail', { language: name }),
    );
  };

  const changeTheme = (value: ThemeMode) => {
    applyTheme(value);
    updateSettings({ theme: value });
  };

  const themes: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: t('common.light'), icon: <Sun className="h-4 w-4" /> },
    { value: 'dark', label: t('common.dark'), icon: <Moon className="h-4 w-4" /> },
    { value: 'system', label: t('common.system'), icon: <Palette className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
          <Languages className="h-4 w-4 text-brand-500" /> {t('common.language')}
        </h3>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          {t('general.languageHint')}
        </p>
        <div className="mt-4 max-w-sm">
          <Field label={t('common.language')}>
            <Select value={language} onChange={(e) => changeLanguage(e.target.value as Language)}>
              {LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
          <Globe2 className="h-4 w-4 text-brand-500" /> {t('general.regionalTitle')}
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t('general.baseCurrency')} hint={t('general.baseCurrencyHint')}>
            <Select value={baseCurrency} onChange={(e) => changeBase(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {currencyName(c.code)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t('general.regionalFormat')}
            hint={t('general.regionalFormatHint')}
          >
            <Select
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value);
                updateSettings({ locale: e.target.value });
              }}
            >
              {REGIONAL_LOCALES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('general.weekStarts')}>
            <Select
              value={String(weekStartsOn)}
              onChange={(e) => {
                const value = Number(e.target.value) === 0 ? 0 : 1;
                setWeekStartsOn(value);
                updateSettings({ weekStartsOn: value });
              }}
            >
              <option value="1">{t('general.monday')}</option>
              <option value="0">{t('general.sunday')}</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
          {t('general.appearance')}
        </h3>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          {t('general.appearanceHint')}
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
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
          {t('general.about')}
        </h3>
        <div className="mt-3 space-y-1.5 text-xs text-ink-500 dark:text-ink-400">
          <p>
            {t('general.version')}{' '}
            <strong className="text-ink-700 dark:text-ink-200">{APP_VERSION}.0</strong> ·{' '}
            {t('general.localFirst')}
          </p>
          <p>{t('general.privacy')}</p>
          <p>
            {t('general.backupAdvice')}{' '}
            <strong>{t('general.dataTab')}</strong> {t('general.backupAdviceEnd')}
          </p>
        </div>
      </Card>
    </div>
  );
}
