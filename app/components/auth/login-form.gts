import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import type RouterService from '@ember/routing/router-service';
import type SessionService from 'taskflow/services/session';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import { DEMO_PASSWORD } from 'taskflow/types/session';

export default class LoginForm extends Component {
  @service declare session: SessionService;
  @service declare router: RouterService;

  @tracked email = '';
  @tracked password = '';
  @tracked isLoading = false;
  @tracked errorKey = '';

  demoPassword = DEMO_PASSWORD;

  @action
  updateEmail(value: string): void {
    this.email = value;
    this.errorKey = '';
  }

  @action
  updatePassword(value: string): void {
    this.password = value;
    this.errorKey = '';
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    if (this.isLoading) {
      return;
    }

    this.isLoading = true;
    this.errorKey = '';

    try {
      const authenticated = await this.session.authenticate(
        this.email,
        this.password,
      );

      if (!authenticated) {
        this.errorKey = 'auth.invalid-credentials';
        return;
      }

      this.password = '';

      void this.router.replaceWith('index');
    } catch {
      this.errorKey = 'auth.server-error';
    } finally {
      this.isLoading = false;
    }
  }

  <template>
    <div
      class="w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-card sm:p-8"
      data-test-login-form
    >
      <div
        class="mx-auto flex-center size-14 rounded-card bg-brand text-on-brand"
      >
        <Icon @name="layers" @size="xl" />
      </div>

      <h1 class="mt-6 text-center text-2xl font-bold text-content">
        {{t "auth.title"}}
      </h1>

      <p class="mt-2 text-center text-sm text-muted">
        {{t "auth.description"}}
      </p>

      <form class="mt-8 flex flex-col gap-5" {{on "submit" this.submit}}>
        <Input
          @id="login-email"
          @type="email"
          @label={{t "auth.email"}}
          @value={{this.email}}
          @onChange={{this.updateEmail}}
          @required={{true}}
          @disabled={{this.isLoading}}
          autocomplete="username"
          dir="ltr"
          data-test-login-email
        />

        <Input
          @id="login-password"
          @type="password"
          @label={{t "auth.password"}}
          @value={{this.password}}
          @onChange={{this.updatePassword}}
          @required={{true}}
          @disabled={{this.isLoading}}
          autocomplete="current-password"
          data-test-login-password
        />

        {{#if this.errorKey}}
          <div
            class="rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
            role="alert"
            data-test-login-error
          >
            {{t this.errorKey}}
          </div>
        {{/if}}

        <Button
          @type="submit"
          @size="lg"
          @fullWidth={{true}}
          @loading={{this.isLoading}}
          data-test-login-submit
        >
          {{t "auth.login"}}
        </Button>
      </form>

      <div class="mt-6 rounded-input bg-surface-hover p-4 text-xs text-muted">
        <p class="font-semibold">
          {{t "auth.demo-account"}}
        </p>

        <ul class="mt-2 space-y-1" dir="ltr">
          <li>sara@example.com — {{t "role.admin"}}</li>
          <li>ali@example.com — {{t "role.manager"}}</li>
          <li>maryam@example.com — {{t "role.member"}}</li>
        </ul>

        <p class="mt-3">
          {{t "auth.demo-password"}}:
          <code dir="ltr">{{this.demoPassword}}</code>
        </p>
      </div>
    </div>
  </template>
}
