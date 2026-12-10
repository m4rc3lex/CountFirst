import { enUS, es as esES, fr as frFR, ptBR } from 'date-fns/locale';
import type { Locale } from 'date-fns';

export type Language = 'es' | 'en' | 'pt' | 'fr';

export interface LanguageInfo {
  code: Language;
  /** Name written in the language itself. */
  name: string;
  /** Default regional locale used for numbers, money and dates. */
  locale: string;
  dateLocale: Locale;
}

export const LANGUAGES: LanguageInfo[] = [
  { code: 'es', name: 'Español', locale: 'es-ES', dateLocale: esES },
  { code: 'en', name: 'English', locale: 'en-US', dateLocale: enUS },
  { code: 'pt', name: 'Português', locale: 'pt-BR', dateLocale: ptBR },
  { code: 'fr', name: 'Français', locale: 'fr-FR', dateLocale: frFR },
];

export const DEFAULT_LANGUAGE: Language = 'es';
export const DEFAULT_LOCALE = 'es-ES';

export const REGIONAL_LOCALES = [
  { value: 'es-ES', label: 'Español (España)' },
  { value: 'es-MX', label: 'Español (México)' },
  { value: 'es-AR', label: 'Español (Argentina)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'pt-PT', label: 'Português (Portugal)' },
  { value: 'fr-FR', label: 'Français (France)' },
] as const;

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((item) => item.code === value);
}

export function languageFromLocale(locale: string | undefined | null): Language {
  const tag = (locale ?? '').toLowerCase();
  if (tag.startsWith('en')) return 'en';
  if (tag.startsWith('pt')) return 'pt';
  if (tag.startsWith('fr')) return 'fr';
  return 'es';
}

export function languageInfo(language: Language): LanguageInfo {
  return LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[0];
}

export function localeForLanguage(language: Language): string {
  return languageInfo(language).locale;
}

export function dateLocaleFor(tag: string): Locale {
  const language = languageFromLocale(tag);
  return languageInfo(language).dateLocale;
}

/** Patterns per language so dates read naturally instead of translating word by word. */
export interface DatePatterns {
  long: string;
  medium: string;
  short: string;
  month: string;
  monthShort: string;
  weekday: string;
  weekdayDate: string;
  dayMonth: string;
}

export const DATE_PATTERNS: Record<Language, DatePatterns> = {
  es: {
    long: "EEEE, d 'de' MMMM 'de' yyyy",
    medium: "d 'de' MMM yyyy",
    short: 'd MMM',
    month: "MMMM 'de' yyyy",
    monthShort: 'MMM yy',
    weekday: 'EEEE',
    weekdayDate: "EEEE, d 'de' MMMM",
    dayMonth: "d 'de' MMMM",
  },
  en: {
    long: 'EEEE, MMMM d, yyyy',
    medium: 'MMM d, yyyy',
    short: 'MMM d',
    month: 'MMMM yyyy',
    monthShort: 'MMM yy',
    weekday: 'EEEE',
    weekdayDate: 'EEEE, MMMM d',
    dayMonth: 'MMMM d',
  },
  pt: {
    long: "EEEE, d 'de' MMMM 'de' yyyy",
    medium: "d 'de' MMM yyyy",
    short: 'd MMM',
    month: "MMMM 'de' yyyy",
    monthShort: 'MMM yy',
    weekday: 'EEEE',
    weekdayDate: "EEEE, d 'de' MMMM",
    dayMonth: "d 'de' MMMM",
  },
  fr: {
    long: 'EEEE d MMMM yyyy',
    medium: 'd MMM yyyy',
    short: 'd MMM',
    month: 'MMMM yyyy',
    monthShort: 'MMM yy',
    weekday: 'EEEE',
    weekdayDate: 'EEEE d MMMM',
    dayMonth: 'd MMMM',
  },
};

/** Best-effort language detection for first installs. */
export function detectLanguage(): Language {
  if (typeof navigator === 'undefined') return DEFAULT_LANGUAGE;
  const candidate = navigator.languages?.[0] ?? navigator.language ?? '';
  return languageFromLocale(candidate);
}

export function detectLocale(language: Language): string {
  if (typeof navigator === 'undefined') return localeForLanguage(language);
  const candidate = navigator.languages?.[0] ?? navigator.language ?? '';
  return candidate || localeForLanguage(language);
}
