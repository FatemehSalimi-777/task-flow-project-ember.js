import Component from '@glimmer/component';
import { ICONS, type IconName } from 'taskflow/constants/icons';

type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface IconSignature {
  Args: {
    name: IconName;
    size?: IconSize;
    strokeWidth?: number;
  };

  Element: SVGSVGElement;
}

const ICON_SIZES: Record<IconSize, string> = {
  xs: 'size-3',
  sm: 'size-4',
  md: 'size-5',
  lg: 'size-6',
  xl: 'size-8',
};

export default class Icon extends Component<IconSignature> {
  get paths(): readonly string[] {
    return ICONS[this.args.name];
  }

  get iconClasses(): string {
    const size = this.args.size ?? 'md';

    return `shrink-0 ${ICON_SIZES[size]}`;
  }

  get strokeWidth(): number {
    return this.args.strokeWidth ?? 2;
  }

  <template>
    <svg
      class={{this.iconClasses}}
      ...attributes
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={{this.strokeWidth}}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {{#each this.paths as |pathData|}}
        <path d={{pathData}}></path>
      {{/each}}
    </svg>
  </template>
}
