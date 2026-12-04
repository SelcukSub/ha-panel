import { tr, type Copy } from './tr';
import { en } from './en';
import { setLocaleState, type Locale } from './locale';

export { getLocale, intlLocale, getCurrency, type Locale } from './locale';
export type { Copy } from './tr';

/** The active UI copy. Components read it at render time, so setLocale() before the first render switches the language. */
export const copy: Copy = { ...tr };

export function setLocale(locale: Locale, currency?: string): void {
  setLocaleState(locale, currency ?? (locale === 'tr' ? '₺' : '€'));
  Object.assign(copy, locale === 'en' ? en : tr);
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}
