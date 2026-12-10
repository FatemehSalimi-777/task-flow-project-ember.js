import Component from '@glimmer/component';
import { LinkTo } from '@ember/routing';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';
import { service } from '@ember/service';

import Icon from 'taskflow/components/ui/icon';

import type SessionService from 'taskflow/services/session';
import {
  MAIN_NAVIGATION,
  SECONDARY_NAVIGATION,
} from 'taskflow/constants/navigation';

interface SidebarSignature {
  Args: {
    collapsed: boolean;
    onNavigate: () => void;
  };
}

export default class Sidebar extends Component<SidebarSignature> {
  @service declare session: SessionService;

  get mainNavigation() {
    return MAIN_NAVIGATION.filter((item) => this.session.canAccess(item.route));
  }

  get secondaryNavigation() {
    return SECONDARY_NAVIGATION.filter((item) =>
      this.session.canAccess(item.route),
    );
  }

  get linkClasses(): string {
    return [
      'flex min-h-11 items-center gap-3 rounded-button px-3 py-2.5',
      'text-sm font-medium text-muted transition-colors',
      'hover:bg-surface-hover hover:text-content',
      '[&.active]:bg-brand [&.active]:text-on-brand',
      this.args.collapsed ? 'md:justify-center' : '',
    ].join(' ');
  }

  <template>
    <aside
      class="flex h-full w-full flex-col overflow-y-auto bg-surface p-3 transition-theme scrollbar-thin"
      data-test-sidebar
    >
      <LinkTo
        @route="index"
        class="flex min-h-12 items-center gap-3 px-2"
        {{on "click" @onNavigate}}
      >
        <span
          class="flex-center size-9 shrink-0 rounded-button bg-brand text-on-brand"
        >
          <Icon @name="layers" @size="lg" />
        </span>

        <span
          class="text-lg font-bold text-content {{if @collapsed 'md:sr-only'}}"
        >
          {{t "app.name"}}
        </span>
      </LinkTo>

      <nav
        class="mt-8 flex flex-col gap-1"
        aria-label={{t "layout.main-navigation"}}
      >
        <p
          class="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-muted
            {{if @collapsed 'md:sr-only'}}"
        >
          {{t "common.workspace"}}
        </p>

        {{#each this.mainNavigation key="route" as |item|}}
          <LinkTo
            @route={{item.route}}
            class={{this.linkClasses}}
            title={{t item.label}}
            data-test-nav={{item.route}}
            {{on "click" @onNavigate}}
          >
            <Icon @name={{item.icon}} @size="md" />

            <span class={{if @collapsed "md:sr-only"}}>
              {{t item.label}}
            </span>
          </LinkTo>
        {{/each}}
      </nav>

      <nav
        class="mt-auto flex flex-col gap-1 border-t border-border pt-4"
        aria-label={{t "layout.secondary-navigation"}}
      >
        {{#each this.secondaryNavigation key="route" as |item|}}
          <LinkTo
            @route={{item.route}}
            class={{this.linkClasses}}
            title={{t item.label}}
            data-test-nav={{item.route}}
            {{on "click" @onNavigate}}
          >
            <Icon @name={{item.icon}} @size="md" />

            <span class={{if @collapsed "md:sr-only"}}>
              {{t item.label}}
            </span>
          </LinkTo>
        {{/each}}
      </nav>
    </aside>
  </template>
}
