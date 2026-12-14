import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import ThemeSwitcher from 'taskflow/components/layout/theme-switcher';
import LanguageSwitcher from 'taskflow/components/layout/language-switcher';
import UserMenu from 'taskflow/components/layout/user-menu';

interface HeaderSignature {
  Args: {
    collapsed: boolean;
    mobileOpen: boolean;
    onToggleSidebar: () => void;
    onToggleMobile: () => void;
    onKeydown: (event: KeyboardEvent) => void;
  };
}

const Header: TOC<HeaderSignature> = <template>
  <header
    class="sticky top-0 z-20 flex h-header shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 transition-theme md:px-6"
    data-test-header
  >
    <div class="flex items-center gap-2">
      <Button
        @variant="ghost"
        @size="md"
        @onClick={{@onToggleSidebar}}
        class="hidden md:inline-flex"
        aria-label={{t "layout.toggle-sidebar"}}
        title={{t "layout.toggle-sidebar"}}
        aria-controls="taskflow-sidebar"
        aria-expanded={{if @collapsed "false" "true"}}
        data-test-toggle-sidebar
      >
        <Icon @name="panel-left" @size="md" />
      </Button>

      <Button
        @variant="ghost"
        @size="md"
        @onClick={{@onToggleMobile}}
        @onKeydown={{@onKeydown}}
        class="md:hidden"
        aria-label={{t "layout.toggle-navigation"}}
        title={{t "layout.toggle-navigation"}}
        aria-controls="taskflow-sidebar"
        aria-expanded={{if @mobileOpen "true" "false"}}
        data-test-toggle-mobile
      >
        {{#if @mobileOpen}}
          <Icon @name="x" @size="md" />
        {{else}}
          <Icon @name="menu" @size="md" />
        {{/if}}
      </Button>
    </div>

    <div class="flex items-center gap-3">
      <LanguageSwitcher />
      <ThemeSwitcher />
      <UserMenu />
    </div>
  </header>
</template>;

export default Header;
