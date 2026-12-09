import type { TOC } from '@ember/component/template-only';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';
import ThemeSwitcher from 'taskflow/components/layout/theme-switcher';

interface HeaderSignature {
  Args: {
    collapsed: boolean;
    mobileOpen: boolean;
    onToggleSidebar: () => void;
    onToggleMobile: () => void;
  };
}

const Header: TOC<HeaderSignature> = <template>
  <header
    class="sticky top-0 z-20 flex h-header shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 transition-theme md:px-6"
    data-test-header
  >
    <div class="flex items-center gap-3">
      <Button
        @variant="ghost"
        @size="sm"
        @onClick={{@onToggleMobile}}
        class="md:hidden"
        aria-label="Toggle navigation"
        aria-expanded={{if @mobileOpen "true" "false"}}
        aria-controls="taskflow-sidebar"
        data-test-mobile-toggle
      >
        <Icon @name={{if @mobileOpen "x" "menu"}} @size="lg" />
      </Button>

      <Button
        @variant="ghost"
        @size="sm"
        @onClick={{@onToggleSidebar}}
        class="hidden md:inline-flex"
        aria-label="Toggle sidebar"
        aria-expanded={{if @collapsed "false" "true"}}
        aria-controls="taskflow-sidebar"
        data-test-sidebar-toggle
      >
        <Icon @name="panel-left" @size="lg" />
      </Button>

      <span class="font-semibold text-content">
        Workspace
      </span>
    </div>

    <div class="flex items-center gap-3">
      <ThemeSwitcher />
      <span class="hidden text-xs text-muted sm:inline">
        TaskFlow
      </span>

      <div
        class="flex-center size-9 rounded-full bg-surface-hover text-content"
      >
        <Icon @name="user" @size="sm" />
      </div>
    </div>
  </header>
</template>;

export default Header;
