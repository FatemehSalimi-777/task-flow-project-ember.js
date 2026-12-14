import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import type { Notification } from 'taskflow/types/entities';

export default class NotificationsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;
  @service declare session: SessionService;

  override async model(): Promise<Notification[] | null> {
    const userId = this.session.user?.id;

    if (!userId) {
      return null;
    }

    try {
      const notifications = await this.api.findAll('notifications', {
        userId,
      });

      return notifications.sort(
        (first, second) =>
          new Date(second.createdAt).getTime() -
          new Date(first.createdAt).getTime(),
      );
    } catch {
      return null;
    }
  }
}
