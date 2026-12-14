import Service from '@ember/service';
import { module, test } from 'qunit';
import { visit, findAll } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import type {
  EntityMap,
  Notification,
  ResourceName,
} from 'taskflow/types/entities';

import type { QueryParams } from 'taskflow/services/api';

const NOTIFICATIONS: Notification[] = [
  {
    id: 'notification-old',
    userId: 'u-1',
    type: 'task-assigned',
    entityType: 'task',
    entityId: 't-1',
    read: true,
    createdAt: '2026-12-10T09:00:00Z',
  },
  {
    id: 'notification-new',
    userId: 'u-1',
    type: 'comment-added',
    entityType: 'comment',
    entityId: 'c-1',
    read: false,
    createdAt: '2026-12-12T09:00:00Z',
  },
  {
    id: 'notification-other',
    userId: 'u-2',
    type: 'project-updated',
    entityType: 'project',
    entityId: 'p-1',
    read: false,
    createdAt: '2026-12-13T09:00:00Z',
  },
];

class NotificationsApi extends Service {
  protected notifications: Notification[] = NOTIFICATIONS;

  findAll<K extends ResourceName>(
    resource: K,
    params?: QueryParams,
  ): Promise<EntityMap[K][]> {
    const records: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      notifications: this.notifications,
    };

    const result: EntityMap[K][] = records[resource] ?? [];

    if (resource !== 'notifications' || typeof params?.userId !== 'string') {
      return Promise.resolve(result);
    }

    return Promise.resolve(
      result.filter(
        (record) => 'userId' in record && record.userId === params.userId,
      ),
    );
  }
}

class EmptyNotificationsApi extends NotificationsApi {
  protected override notifications: Notification[] = [];
}

class FailingNotificationsApi extends Service {
  findAll<K extends ResourceName>(): Promise<EntityMap[K][]> {
    return Promise.reject(new Error('API unavailable'));
  }
}

module('Acceptance | notifications', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    this.owner.register('service:api', NotificationsApi);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it displays current user notifications in descending date order', async function (assert) {
    await visit('/notifications');

    assert.dom('[data-test-notification-list]').exists();

    assert.dom('[data-test-notification-item]').exists({ count: 2 });

    assert
      .dom('[data-test-notification-item="notification-other"]')
      .doesNotExist();

    const renderedIds = findAll('[data-test-notification-item]').map(
      (element) => element.getAttribute('data-test-notification-item'),
    );

    assert.deepEqual(renderedIds, ['notification-new', 'notification-old']);

    assert
      .dom(
        '[data-test-notification-item="notification-new"] [data-test-notification-status]',
      )
      .hasText('Unread');

    assert
      .dom(
        '[data-test-notification-item="notification-old"] [data-test-notification-status]',
      )
      .hasText('Read');
  });

  test('it displays an empty state when no notifications exist', async function (assert) {
    this.owner.register('service:api', EmptyNotificationsApi);

    await visit('/notifications');

    assert.dom('[data-test-notification-empty]').exists();

    assert.dom('[data-test-notification-item]').doesNotExist();

    assert.dom('[data-test-notifications-error]').doesNotExist();
  });

  test('it handles notification API errors', async function (assert) {
    this.owner.register('service:api', FailingNotificationsApi);

    await visit('/notifications');

    assert.dom('[data-test-notifications-error]').exists();

    assert.dom('[data-test-notification-list]').doesNotExist();

    assert.dom('[data-test-notification-empty]').doesNotExist();
  });
});
