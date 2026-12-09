import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type ThemeService from 'taskflow/services/theme';
import type { IconName } from 'taskflow/constants/icons';

import { isThemePreference, type ThemePreference } from 'taskflow/types/theme';

const THEME_OPTIONS: readonly {
  value: ThemePreference;
  label: string;
}[] = [
  { value: 'light', label: 'theme.light' },
  { value: 'dark', label: 'theme.dark' },
  { value: 'system', label: 'theme.system' },
];

export default class ThemeSwitcher extends Component {
  @service declare theme: ThemeService;

  get currentIcon(): IconName {
    switch (this.theme.preference) {
      case 'light':
        return 'sun';

      case 'dark':
        return 'moon';

      default:
        return 'monitor';
    }
  }

  get options() {
    return THEME_OPTIONS.map((item) => ({
      ...item,
      selected: item.value === this.theme.preference,
    }));
  }

  @action
  handleChange(event: Event): void {
    const target = event.target;

    if (
      target instanceof HTMLSelectElement &&
      isThemePreference(target.value)
    ) {
      this.theme.setTheme(target.value);
    }
  }

  <template>
    <div class="relative flex items-center" data-test-theme-switcher>
      <div class="pointer-events-none absolute inset-s-3 text-muted">
        <Icon @name={{this.currentIcon}} @size="sm" />
      </div>

      <select
        class="h-9 appearance-none rounded-input border border-border bg-surface ps-9 pe-8 text-xs font-medium text-content transition-colors hover:bg-surface-hover"
        aria-label={{t "theme.label"}}
        data-test-theme-select
        {{on "change" this.handleChange}}
      >
        {{#each this.options key="value" as |item|}}
          <option value={{item.value}} selected={{item.selected}}>
            {{t item.label}}
          </option>
        {{/each}}
      </select>

      <div class="pointer-events-none absolute inset-e-2 text-muted">
        <Icon @name="chevron-down" @size="xs" />
      </div>
    </div>
  </template>
}
