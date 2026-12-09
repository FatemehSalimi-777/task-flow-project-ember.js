import Service, { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import type IntlService from 'ember-intl/services/intl';

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  isAppLocale,
  type AppLocale,
  type TextDirection,
} from 'taskflow/types/locale';

export default class LocaleService extends Service {
  @service declare intl: IntlService;

  @tracked currentLocale: AppLocale = DEFAULT_LOCALE;

  get direction(): TextDirection {
    return this.currentLocale === 'fa-ir' ? 'rtl' : 'ltr';
  }

  get isPersian(): boolean {
    return this.currentLocale === 'fa-ir';
  }

  initialize(): void {
    this.applyLocale(this.readLocale());
  }

  setLocale(locale: AppLocale): void {
    this.applyLocale(locale);

    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Keep the selected locale for the current session.
    }
  }

  private readLocale(): AppLocale {
    try {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);

      return isAppLocale(stored) ? stored : DEFAULT_LOCALE;
    } catch {
      return DEFAULT_LOCALE;
    }
  }

  private applyLocale(locale: AppLocale): void {
    this.currentLocale = locale;

    this.intl.setLocale(
      locale === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [locale, DEFAULT_LOCALE],
    );

    document.documentElement.lang = locale;
    document.documentElement.dir = this.direction;
  }
}

declare module '@ember/service' {
  interface Registry {
    locale: LocaleService;
  }
}
