import Component from '@glimmer/component';
import { formatDate, t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { Notification, NotificationType } from 'taskflow/types/entities';
import type { IconName } from 'taskflow/constants/icons';

interface NotificationItemSignature {
  Args: {
    notification: Notification;
  };
}

const NOTIFICATION_ICONS: Record<NotificationType, IconName> = {
  'task-assigned': 'user',
  'task-updated': 'list-checks',
  'comment-added': 'info',
  'deadline-reminder': 'calendar',
  'project-updated': 'folder',
};

export default class NotificationItem extends Component<NotificationItemSignature> {
  get iconName(): IconName {
    return NOTIFICATION_ICONS[this.args.notification.type];
  }

  get typeKey(): string {
    return `notifications.types.${this.args.notification.type}`;
  }

  get entityTypeKey(): string {
    return `notifications.entities.${this.args.notification.entityType}`;
  }

  get statusKey(): string {
    return this.args.notification.read
      ? 'notifications.read'
      : 'notifications.unread';
  }

  get cardClasses(): string {
    return this.args.notification.read
      ? 'rounded-card border border-border bg-surface p-5'
      : 'rounded-card border border-brand bg-surface-hover p-5';
  }

  get statusClasses(): string {
    return this.args.notification.read
      ? 'bg-surface-hover text-muted'
      : 'bg-info-soft text-info';
  }

  get createdAtDate(): Date {
    return new Date(this.args.notification.createdAt);
  }

  <template>
    <article
      class={{this.cardClasses}}
      data-test-notification-item={{@notification.id}}
    >
      <div class="flex min-w-0 items-start gap-4">
        <div
          class="flex-center size-10 shrink-0 rounded-card bg-surface-hover text-brand"
        >
          <Icon @name={{this.iconName}} @size="lg" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <h2
              class="break-words font-semibold text-content"
              data-test-notification-title
            >
              {{t this.typeKey}}
            </h2>

            <span
              class="rounded-full px-3 py-1 text-xs font-medium
                {{this.statusClasses}}"
              data-test-notification-status
            >
              {{t this.statusKey}}
            </span>
          </div>

          <p class="mt-2 text-sm text-muted" data-test-notification-entity>
            {{t "notifications.related-entity"}}
            {{t this.entityTypeKey}}
          </p>

          <time
            class="mt-3 block text-xs text-muted"
            datetime={{@notification.createdAt}}
            data-test-notification-date
          >
            {{formatDate this.createdAtDate}}
          </time>
        </div>
      </div>
    </article>
  </template>
}
