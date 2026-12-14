import Component from '@glimmer/component';
import { action } from '@ember/object';
import { on } from '@ember/modifier';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';

type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonType = 'button' | 'submit' | 'reset';

interface ButtonSignature {
  Args: {
    variant?: ButtonVariant;
    size?: ButtonSize;
    type?: ButtonType;
    disabled?: boolean;
    loading?: boolean;
    fullWidth?: boolean;
    onClick?: (event: MouseEvent) => void;
    onKeydown?: (event: KeyboardEvent) => void;
  };

  Blocks: {
    default: [];
  };

  Element: HTMLButtonElement;
}

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 rounded-button border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-brand text-on-brand hover:bg-brand-hover',

  secondary: 'border-transparent bg-surface-hover text-content hover:bg-border',

  danger: 'border-transparent bg-danger-soft text-danger hover:border-danger',

  outline: 'border-border bg-transparent text-content hover:bg-surface-hover',

  ghost:
    'border-transparent bg-transparent text-content hover:bg-surface-hover',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 py-1.5 text-xs',

  md: 'min-h-10 px-4 py-2 text-sm',

  lg: 'min-h-12 px-6 py-3 text-base',
};

export default class Button extends Component<ButtonSignature> {
  get buttonType(): ButtonType {
    return this.args.type ?? 'button';
  }

  get variant(): ButtonVariant {
    return this.args.variant ?? 'primary';
  }

  get size(): ButtonSize {
    return this.args.size ?? 'md';
  }

  get isDisabled(): boolean {
    return Boolean(this.args.disabled || this.args.loading);
  }

  get buttonClasses(): string {
    return [
      BASE_CLASSES,
      BUTTON_VARIANTS[this.variant],
      BUTTON_SIZES[this.size],
      this.args.fullWidth ? 'w-full' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  @action
  handleClick(event: MouseEvent): void {
    if (this.isDisabled) {
      return;
    }

    this.args.onClick?.(event);
  }
  @action
  handleKeydown(event: KeyboardEvent): void {
    this.args.onKeydown?.(event);
  }

  <template>
    <button
      class={{this.buttonClasses}}
      ...attributes
      type={{this.buttonType}}
      disabled={{this.isDisabled}}
      aria-busy={{if @loading "true" "false"}}
      {{on "click" this.handleClick}}
      {{on "keydown" this.handleKeydown}}
    >
      {{#if @loading}}
        <span
          class="size-4 shrink-0 rounded-full border-2 border-current border-e-transparent motion-safe:animate-spin"
          aria-hidden="true"
        ></span>
      {{/if}}

      {{yield}}
    </button>
  </template>
}
