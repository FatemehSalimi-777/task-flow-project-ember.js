import Component from '@glimmer/component';
import { action } from '@ember/object';
import { on } from '@ember/modifier';

type InputType =
  'text' | 'email' | 'password' | 'number' | 'search' | 'tel' | 'url' | 'date';

interface InputSignature {
  Args: {
    id: string;
    value: string;
    label: string;
    onChange: (value: string) => void;
    type?: InputType;
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    required?: boolean;
    readOnly?: boolean;
  };

  Element: HTMLInputElement;
}

const BASE_CLASSES =
  'block min-h-10 w-full rounded-input border bg-surface px-3 py-2 text-sm text-content placeholder:text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-surface-hover';

export default class Input extends Component<InputSignature> {
  get inputType(): InputType {
    return this.args.type ?? 'text';
  }

  get hasError(): boolean {
    return Boolean(this.args.error);
  }

  get inputClasses(): string {
    const stateClasses = this.hasError
      ? 'border-danger focus-visible:ring-danger'
      : 'border-border hover:border-muted focus-visible:border-brand focus-visible:ring-brand';

    return `${BASE_CLASSES} ${stateClasses}`;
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
  handleInput(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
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

      <input
        class={{this.inputClasses}}
        ...attributes
        id={{@id}}
        type={{this.inputType}}
        value={{@value}}
        placeholder={{@placeholder}}
        disabled={{@disabled}}
        required={{@required}}
        readonly={{@readOnly}}
        aria-invalid={{if this.hasError "true" "false"}}
        aria-describedby={{this.describedBy}}
        {{on "input" this.handleInput}}
      />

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
