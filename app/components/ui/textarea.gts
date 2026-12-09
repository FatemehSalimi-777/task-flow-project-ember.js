import Component from '@glimmer/component';
import { action } from '@ember/object';
import { on } from '@ember/modifier';

interface TextareaSignature {
  Args: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    rows?: number;
    maxLength?: number;
    showCount?: boolean;
    hint?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
  };

  Element: HTMLTextAreaElement;
}

const BASE_CLASSES =
  'block w-full resize-y rounded-input border bg-surface px-3 py-2 text-sm text-content placeholder:text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-surface-hover';

export default class Textarea extends Component<TextareaSignature> {
  get rows(): number {
    return this.args.rows ?? 4;
  }

  get hasError(): boolean {
    return Boolean(this.args.error);
  }

  get characterCount(): number {
    return this.args.value.length;
  }

  get textareaClasses(): string {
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

  get countId(): string {
    return `${this.args.id}-count`;
  }

  get describedBy(): string | undefined {
    const ids: string[] = [];

    if (this.args.hint) {
      ids.push(this.hintId);
    }

    if (this.args.error) {
      ids.push(this.errorId);
    }

    if (this.args.showCount) {
      ids.push(this.countId);
    }

    return ids.length ? ids.join(' ') : undefined;
  }

  @action
  handleInput(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLTextAreaElement) {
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

      <textarea
        class={{this.textareaClasses}}
        ...attributes
        id={{@id}}
        value={{@value}}
        rows={{this.rows}}
        maxlength={{@maxLength}}
        placeholder={{@placeholder}}
        required={{@required}}
        disabled={{@disabled}}
        readonly={{@readOnly}}
        aria-invalid={{if this.hasError "true" "false"}}
        aria-describedby={{this.describedBy}}
        {{on "input" this.handleInput}}
      ></textarea>

      <div class="flex items-start justify-between gap-3">
        <div class="flex flex-col gap-1">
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

        {{#if @showCount}}
          <span id={{this.countId}} class="shrink-0 text-xs text-muted">
            {{this.characterCount}}{{#if @maxLength}}
              /
              {{@maxLength}}
            {{/if}}
          </span>
        {{/if}}
      </div>
    </div>
  </template>
}
