import Component from '@glimmer/component';
import { t } from 'ember-intl';

// import Icon from 'taskflow/components/ui/icon';
import NotificationItem from 'taskflow/components/notifications/notification-item';

import type { Notification } from 'taskflow/types/entities';

interface NotificationListSignature {
  Args: {
    notifications: Notification[];
  };
}

export default class NotificationList extends Component<NotificationListSignature> {
  get hasNotifications(): boolean {
    return this.args.notifications.length > 0;
  }

  <template>
    {{#if this.hasNotifications}}
      <div class="mt-6 space-y-3" data-test-notification-list>
        {{#each @notifications as |notification|}}
          <NotificationItem @notification={{notification}} />
        {{/each}}
      </div>
    {{else}}
      <div
        class="mt-6 rounded-card border border-border bg-surface p-10 text-center"
        data-test-notification-empty
      >
        {{! <Icon @name="bell" @size="xl" /> }}

        <p class="mt-4 font-semibold text-content">
          {{t "notifications.empty"}}
        </p>
      </div>
    {{/if}}
  </template>
}
