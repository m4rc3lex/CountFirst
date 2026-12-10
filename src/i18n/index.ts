import en from './messages/en.json';
import es from './messages/es.json';
import fr from './messages/fr.json';
import pt from './messages/pt.json';
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  localeForLanguage,
  type Language,
} from './config';

export type TranslationKey = string;

type Messages = Record<string, string>;
type Vars = Record<string, string | number>;

const DICTIONARIES: Record<Language, Messages> = {
  es: es as Messages,
  en: en as Messages,
  pt: pt as Messages,
  fr: fr as Messages,
};

import { setActiveDateLocale } from '../lib/dates';

let activeLanguage: Language = DEFAULT_LANGUAGE;

const LANGUAGE_KEY = 'countfirst.language';
const LOCALE_KEY = 'countfirst.locale';

/** Applies both the interface language and the regional formatting locale. */
export function applyLocale(language: Language, locale: string, persist = true): void {
  setActiveLanguage(language);
  setActiveDateLocale(locale);
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
      localStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // Private mode or storage disabled: formatting still works for this session.
    }
  }
}

/**
 * Language saved outside the vault so the lock screen and the splash can be
 * rendered in the user's language before the encrypted data is available.
 */
export function readStoredLocale(): { language: Language; locale: string } | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const language = localStorage.getItem(LANGUAGE_KEY) as Language | null;
    const locale = localStorage.getItem(LOCALE_KEY);
    if (!language || !isLanguage(language)) return null;
    return { language, locale: locale || localeForLanguage(language) };
  } catch {
    return null;
  }
}

export function setActiveLanguage(language: Language): void {
  activeLanguage = language;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
  }
}

export function getActiveLanguage(): Language {
  return activeLanguage;
}

export function hasTranslation(language: Language, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(DICTIONARIES[language] ?? {}, key);
}

export function translate(
  language: Language,
  key: string,
  vars?: Vars,
): string {
  const dictionary = DICTIONARIES[language] ?? DICTIONARIES[DEFAULT_LANGUAGE];
  let text = dictionary[key] ?? DICTIONARIES[DEFAULT_LANGUAGE][key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

/** Translate using the language currently applied to the interface. */
export function t(key: string, vars?: Vars): string {
  return translate(activeLanguage, key, vars);
}

export function tActive(key: string, vars?: Vars): string {
  return translate(activeLanguage, key, vars);
}

/** BCP-47 locale tag for the active language, used as formatting fallback. */
export function activeLocale(): string {
  return localeForLanguage(activeLanguage);
}

export function availableKeys(): string[] {
  return Object.keys(DICTIONARIES[DEFAULT_LANGUAGE]);
}
