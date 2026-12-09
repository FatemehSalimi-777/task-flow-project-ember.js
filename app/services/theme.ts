import Service from '@ember/service';
import { tracked } from '@glimmer/tracking';
import type Owner from '@ember/owner';

import {
  THEME_STORAGE_KEY,
  SYSTEM_THEME_QUERY,
  isThemePreference,
  type ThemePreference,
  type ResolvedTheme,
} from 'taskflow/types/theme';

export default class ThemeService extends Service {
  @tracked preference: ThemePreference = 'system';
  @tracked resolvedTheme: ResolvedTheme = 'light';

  private mediaQuery = window.matchMedia(SYSTEM_THEME_QUERY);

  private handleSystemChange = (): void => {
    if (this.preference === 'system') {
      this.applyTheme();
    }
  };

  constructor(owner: Owner) {
    super(owner);

    this.preference = this.readPreference();

    this.applyTheme();

    this.mediaQuery.addEventListener('change', this.handleSystemChange);
  }

  get isDark(): boolean {
    return this.resolvedTheme === 'dark';
  }

  setTheme(preference: ThemePreference): void {
    this.preference = preference;

    this.savePreference(preference);

    this.applyTheme();
  }

  toggleTheme(): void {
    this.setTheme(this.isDark ? 'light' : 'dark');
  }

  private readPreference(): ThemePreference {
    try {
      const storedValue = window.localStorage.getItem(THEME_STORAGE_KEY);

      return isThemePreference(storedValue) ? storedValue : 'system';
    } catch {
      return 'system';
    }
  }

  private savePreference(preference: ThemePreference): void {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Theme remains available for the current session.
    }
  }

  private applyTheme(): void {
    const theme: ResolvedTheme =
      this.preference === 'system'
        ? this.mediaQuery.matches
          ? 'dark'
          : 'light'
        : this.preference;

    this.resolvedTheme = theme;

    document.documentElement.dataset.theme = theme;
  }

  override willDestroy(): void {
    this.mediaQuery.removeEventListener('change', this.handleSystemChange);

    super.willDestroy();
  }
}

declare module '@ember/service' {
  interface Registry {
    theme: ThemeService;
  }
}
