export type AppLocale = 'en-us' | 'fa-ir';

export type TextDirection = 'ltr' | 'rtl';

export const DEFAULT_LOCALE: AppLocale = 'en-us';

export const LOCALE_STORAGE_KEY = 'taskflow.locale';

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'en-us' || value === 'fa-ir';
}
