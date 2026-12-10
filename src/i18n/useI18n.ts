import { useCallback, useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  DEFAULT_LANGUAGE,
  languageFromLocale,
  localeForLanguage,
  type Language,
} from './config';
import { readStoredLocale, translate } from './index';

export interface I18n {
  t: (key: string, vars?: Record<string, string | number>) => string;
  language: Language;
  locale: string;
}

export function useI18n(): I18n {
  const explicit = useAppStore((s) => s.data?.settings.language);
  const settingsLocale = useAppStore((s) => s.data?.settings.locale);
  const stored = readStoredLocale();
  const locale =
    settingsLocale ?? stored?.locale ?? localeForLanguage(DEFAULT_LANGUAGE);
  const language: Language = explicit ?? stored?.language ?? languageFromLocale(locale);
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(language, key, vars),
    [language],
  );
  return useMemo(() => ({ t, language, locale }), [t, language, locale]);
}
