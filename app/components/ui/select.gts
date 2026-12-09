import Component from '@glimmer/component';
import { action } from '@ember/object';
import { on } from '@ember/modifier';

import Icon from 'taskflow/components/ui/icon';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectSignature {
  Args: {
    id: string;
    label: string;
    value: string;
    options: readonly SelectOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
  };

  Element: HTMLSelectElement;
}

const BASE_CLASSES =
  'block min-h-10 w-full appearance-none rounded-input border bg-surface py-2 ps-3 pe-10 text-sm text-content transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50';

export default class Select extends Component<SelectSignature> {
  get hasError(): boolean {
    return Boolean(this.args.error);
  }

  get selectClasses(): string {
    const stateClasses = this.hasError
      ? 'border-danger focus-visible:ring-danger'
      : 'border-border hover:border-muted focus-visible:border-brand focus-visible:ring-brand';

    return `${BASE_CLASSES} ${stateClasses}`;
  }

  get options() {
    return this.args.options.map((option) => ({
      ...option,
      selected: option.value === this.args.value,
    }));
  }

  get isEmpty(): boolean {
    return this.args.value === '';
  }

  get hintId(): string {
    return `${this.args.id}-hint`;
  }

  get errorId(): string {
    return `${this.args.id}-error`;
  }

  get describedBy(): string | undefined {
    const ids: string[] = [];

    if (this.args.hint) {
      ids.push(this.hintId);
    }

    if (this.args.error) {
      ids.push(this.errorId);
    }

    return ids.length ? ids.join(' ') : undefined;
  }

  @action
  handleChange(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLSelectElement) {
      this.args.onChange(target.value);
    }
  }

  <template>
    <div class="flex w-full flex-col gap-1.5">
      <label for={{@id}} class="text-sm font-medium text-content">
        {{@label}}

        {{#if @required}}
          <span class="text-danger" aria-hidden="true">*</span>
        {{/if}}
      </label>

      <div class="relative">
        <select
          class={{this.selectClasses}}
          ...attributes
          id={{@id}}
          required={{@required}}
          disabled={{@disabled}}
          aria-invalid={{if this.hasError "true" "false"}}
          aria-describedby={{this.describedBy}}
          {{on "change" this.handleChange}}
        >
          {{#if @placeholder}}
            <option value="" selected={{this.isEmpty}} disabled>
              {{@placeholder}}
            </option>
          {{/if}}

          {{#each this.options key="value" as |item|}}
            <option
              value={{item.value}}
              selected={{item.selected}}
              disabled={{item.disabled}}
            >
              {{item.label}}
            </option>
          {{/each}}
        </select>

        <div
          class="pointer-events-none absolute inset-y-0 inset-e-3 flex items-center text-muted"
        >
          <Icon @name="chevron-down" @size="sm" />
        </div>
      </div>

      {{#if @hint}}
        <p id={{this.hintId}} class="text-xs text-muted">
          {{@hint}}
        </p>
      {{/if}}

      {{#if @error}}
        <p id={{this.errorId}} class="text-xs text-danger" role="alert">
          {{@error}}
        </p>
      {{/if}}
    </div>
  </template>
}
