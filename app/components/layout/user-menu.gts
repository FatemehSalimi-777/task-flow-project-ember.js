import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { t } from 'ember-intl';

import type RouterService from '@ember/routing/router-service';
import type SessionService from 'taskflow/services/session';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

export default class UserMenu extends Component {
  @service declare session: SessionService;
  @service declare router: RouterService;

  get roleKey(): string {
    return `role.${this.session.user?.role ?? 'member'}`;
  }

  @action
  logout(): void {
    this.session.invalidate();

    void this.router.replaceWith('login');
  }

  <template>
    {{#if this.session.user}}
      <div class="flex items-center gap-3" data-test-user-menu>
        <div class="flex-center size-9 rounded-full bg-brand text-on-brand">
          <Icon @name="user" @size="sm" />
        </div>

        <div class="min-w-0 max-w-32 sm:max-w-40">
          <p
            class="break-words text-sm font-semibold text-content"
            data-test-user-name
          >
            {{this.session.user.name}}
          </p>

          <p class="break-words text-xs text-muted" data-test-user-role>
            {{t this.roleKey}}
          </p>
        </div>
        <Button
          @variant="ghost"
          @size="sm"
          @onClick={{this.logout}}
          aria-label={{t "auth.logout"}}
          title={{t "auth.logout"}}
          data-test-logout
        >
          <Icon @name="log-out" />
        </Button>
      </div>
    {{/if}}
  </template>
}
