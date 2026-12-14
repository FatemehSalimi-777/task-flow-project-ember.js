import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { t } from 'ember-intl';

import Sidebar from 'taskflow/components/layout/sidebar';
import Header from 'taskflow/components/layout/header';

interface AppShellSignature {
  Blocks: {
    default: [];
  };
}

export default class AppShell extends Component<AppShellSignature> {
  @tracked isCollapsed = false;
  @tracked isMobileOpen = false;

  get sidebarClasses(): string {
    return [
      'shrink-0 border-e border-border bg-surface',
      'md:sticky md:top-0 md:h-dvh',
      'md:transition-[width] md:duration-200',
      'motion-reduce:transition-none',
      this.isMobileOpen
        ? 'fixed inset-y-0 start-0 z-40 flex w-80 max-w-[85vw] shadow-dropdown'
        : 'hidden',
      'md:flex md:static md:z-auto md:max-w-none md:shadow-none',
      this.isCollapsed ? 'md:w-sidebar-collapsed' : 'md:w-sidebar',
    ].join(' ');
  }

  @action
  toggleSidebar(): void {
    this.isCollapsed = !this.isCollapsed;
  }

  @action
  toggleMobile(): void {
    this.isMobileOpen = !this.isMobileOpen;
  }

  @action
  closeMobile(): void {
    this.isMobileOpen = false;
  }

  @action
  handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.isMobileOpen) {
      this.closeMobile();
    }
  }

  <template>
    <div
      class="flex min-h-dvh flex-col bg-background text-content transition-theme md:flex-row"
      data-test-app-shell
    >
      {{#if this.isMobileOpen}}
        <button
          type="button"
          class="fixed inset-0 z-30 bg-black/40 md:hidden"
          aria-label={{t "layout.toggle-navigation"}}
          data-test-sidebar-backdrop
          {{on "click" this.closeMobile}}
        ></button>
      {{/if}}
      <div
        id="taskflow-sidebar"
        class={{this.sidebarClasses}}
        data-test-sidebar-container
      >
        <Sidebar
          @collapsed={{this.isCollapsed}}
          @onNavigate={{this.closeMobile}}
        />
      </div>

      <div class="flex min-w-0 flex-1 flex-col">
        <Header
          @collapsed={{this.isCollapsed}}
          @mobileOpen={{this.isMobileOpen}}
          @onToggleSidebar={{this.toggleSidebar}}
          @onToggleMobile={{this.toggleMobile}}
          @onKeydown={{this.handleKeydown}}
        />

        <main
          id="main-content"
          class="min-w-0 flex-1 p-4 md:p-6 lg:p-8"
          data-test-main-content
        >
          {{yield}}
        </main>

        <footer class="border-t border-border px-6 py-4 text-xs text-muted">
          {{t "app.footer"}}
        </footer>
      </div>
    </div>
  </template>
}
