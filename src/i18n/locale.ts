export type Locale = 'en' | 'tr';

let current: Locale = 'tr';
let currency = '₺';

export const getLocale = (): Locale => current;
/** BCP 47 tag for Intl and toLocale* calls; en-GB keeps a 24-hour clock and day-month order. */
export const intlLocale = (): string => (current === 'tr' ? 'tr-TR' : 'en-GB');
export const getCurrency = (): string => currency;

export function setLocaleState(locale: Locale, currencySymbol: string): void {
  current = locale;
  currency = currencySymbol;
}
