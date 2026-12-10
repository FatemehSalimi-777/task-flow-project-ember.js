import type { TOC } from '@ember/component/template-only';

import ThemeSwitcher from 'taskflow/components/layout/theme-switcher';
import LanguageSwitcher from 'taskflow/components/layout/language-switcher';
import UserMenu from 'taskflow/components/layout/user-menu';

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
      <LanguageSwitcher />
      <ThemeSwitcher />
      <UserMenu />
    </div>
  </header>
</template>;

export default Header;
