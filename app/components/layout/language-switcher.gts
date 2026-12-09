import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type LocaleService from 'taskflow/services/locale';
import { isAppLocale } from 'taskflow/types/locale';

export default class LanguageSwitcher extends Component {
  @service declare locale: LocaleService;

  @action
  handleChange(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLSelectElement && isAppLocale(target.value)) {
      this.locale.setLocale(target.value);
    }
  }

  <template>
    <div class="relative flex items-center">
      <select
        class="h-9 appearance-none rounded-input border border-border bg-surface ps-3 pe-8 text-xs font-medium text-content hover:bg-surface-hover"
        aria-label={{t "language.label"}}
        data-test-language-select
        {{on "change" this.handleChange}}
      >
        <option
          value="en-us"
          lang="en"
          selected={{if this.locale.isPersian false true}}
        >
          English
        </option>

        <option value="fa-ir" lang="fa" selected={{this.locale.isPersian}}>
          فارسی
        </option>
      </select>

      <div class="pointer-events-none absolute inset-e-2 text-muted">
        <Icon @name="chevron-down" @size="xs" />
      </div>
    </div>
  </template>
}
