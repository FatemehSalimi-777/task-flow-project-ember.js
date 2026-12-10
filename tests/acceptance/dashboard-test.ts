import { module, test } from 'qunit';
import { visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'taskflow/tests/helpers';
import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import MockApiService, {
  FailingApiService,
  EmptyApiService,
} from 'taskflow/tests/helpers/mock-api';

module('Acceptance | dashboard', function (hooks) {
  setupApplicationTest(hooks);
  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it displays dashboard statistics', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/');

    assert.dom('[data-test-total-projects]').hasText('2');
    assert.dom('[data-test-total-tasks]').hasText('4');
    assert.dom('[data-test-completed-tasks]').hasText('1');
    assert.dom('[data-test-overdue-tasks]').hasText('1');
    assert.dom('[data-test-active-members]').hasText('3');

    assert.dom('[data-test-project-progress]').exists({ count: 2 });

    assert
      .dom('[data-test-project-progress="p-1"] progress')
      .hasAttribute('value', '33');
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/');

    assert.dom('[data-test-dashboard-error]').exists();
    assert.dom('[data-test-total-projects]').doesNotExist();
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/');

    assert.dom('[data-test-total-projects]').hasText('0');
    assert.dom('[data-test-total-tasks]').hasText('0');
    assert.dom('[data-test-project-progress]').doesNotExist();
    assert.dom('[data-test-dashboard-error]').doesNotExist();
    assert
      .dom('[data-test-task-list="my-tasks"]')
      .includesText('No tasks are assigned to you.');

    assert
      .dom('[data-test-task-list="upcoming-deadlines"]')
      .includesText('No upcoming deadlines.');

    assert
      .dom('[data-test-recent-activity]')
      .includesText('No recent activity.');
  });
  test('it displays task status distribution', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/');

    assert.dom('[data-test-task-status-chart]').exists();

    assert
      .dom('[data-test-task-status="todo"] [data-test-status-count]')
      .hasText('1');

    assert
      .dom('[data-test-task-status="in-progress"] [data-test-status-count]')
      .hasText('1');

    assert
      .dom('[data-test-task-status="review"] [data-test-status-count]')
      .hasText('1');

    assert
      .dom('[data-test-task-status="completed"] [data-test-status-count]')
      .hasText('1');
  });
  test('it displays current user tasks and upcoming deadlines', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/');

    assert
      .dom('[data-test-task-list="my-tasks"] [data-test-task-item]')
      .exists({ count: 1 });

    assert
      .dom('[data-test-task-list="my-tasks"] [data-test-task-item="t-1"]')
      .exists();

    assert
      .dom('[data-test-task-list="upcoming-deadlines"] [data-test-task-item]')
      .exists({ count: 2 });

    assert
      .dom(
        '[data-test-task-list="upcoming-deadlines"] [data-test-task-item="t-3"]',
      )
      .exists();

    assert
      .dom(
        '[data-test-task-list="upcoming-deadlines"] [data-test-task-item="t-4"]',
      )
      .exists();
  });
  test('it displays recent activity with resolved entity names', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/');

    assert
      .dom('[data-test-recent-activity] [data-test-activity-item]')
      .exists({ count: 1 });

    assert.dom('[data-test-activity-item="a-1"]').includesText('Sara Ahmadi');

    assert
      .dom('[data-test-activity-item="a-1"]')
      .includesText('TaskFlow Platform');
  });
});
