import { module, test } from 'qunit';

import { visit, click, currentURL } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';

module('Acceptance | kanban', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    this.owner.register('service:api', MockApiService);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it displays tasks in their corresponding workflow columns', async function (assert) {
    await visit('/kanban');

    assert.strictEqual(currentURL(), '/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-2"]',
      )
      .exists();

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-card="t-4"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-1"]',
      )
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-column-count]',
      )
      .hasText('1');
  });

  test('it navigates from a Kanban card to task details', async function (assert) {
    await visit('/kanban');

    await click('[data-test-kanban-card="t-1"] [data-test-kanban-card-title]');

    assert.strictEqual(currentURL(), '/tasks/t-1');

    assert.dom('[data-test-task-details]').exists();
  });

  test('it displays empty workflow columns when no tasks exist', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-error]').doesNotExist();
  });

  test('it handles Kanban API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/kanban');

    assert.dom('[data-test-kanban-error]').exists();

    assert.dom('[data-test-kanban-board]').doesNotExist();
  });

  test('it allows members to view the Kanban board', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    assert.strictEqual(currentURL(), '/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });
  });
});
