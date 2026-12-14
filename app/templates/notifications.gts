import Component from '@glimmer/component';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';
import NotificationList from 'taskflow/components/notifications/notification-list';

import type { Notification } from 'taskflow/types/entities';

interface NotificationsSignature {
  Args: {
    model: Notification[] | null;
  };
}

export default class NotificationsPage extends Component<NotificationsSignature> {
  get hasModel(): boolean {
    return this.args.model !== null;
  }

  get notifications(): Notification[] {
    return this.args.model ?? [];
  }

  <template>
    <section class="mx-auto max-w-7xl">
      <div>
        <h1 class="text-page-title font-bold text-content" data-test-page-title>
          {{t "notifications.title"}}
        </h1>

        <p class="mt-1 text-muted">
          {{t "notifications.description"}}
        </p>
      </div>

      {{#if this.hasModel}}
        <NotificationList @notifications={{this.notifications}} />
      {{else}}
        <div
          class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
          role="alert"
          data-test-notifications-error
        >
          <div class="flex items-center gap-3 text-danger">
            <Icon @name="info" @size="lg" />

            <p class="font-semibold">
              {{t "notifications.load-error"}}
            </p>
          </div>

          <p class="mt-3 text-sm text-content">
            {{t "dashboard.retry-message"}}
          </p>
        </div>
      {{/if}}
    </section>
  </template>
}
