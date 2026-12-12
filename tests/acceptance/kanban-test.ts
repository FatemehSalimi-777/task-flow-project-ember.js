import { module, test } from 'qunit';

import { visit, click, currentURL, fillIn, select } from '@ember/test-helpers';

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
  test('it filters Kanban cards by search query', async function (assert) {
    await visit('/kanban');

    await fillIn('[data-test-kanban-search]', '  AUTHENTICATION  ');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-2"]',
      )
      .exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 3,
    });
  });
  test('it filters Kanban cards by project', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-project-filter]', 'p-2');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-card="t-4"]')
      .exists();

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-column-count]')
      .hasText('1');

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-column-count]')
      .hasText('0');

    assert.dom('[data-test-kanban-card="t-1"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-2"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-3"]').doesNotExist();
  });
  test('it filters Kanban cards by priority', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-priority-filter]', 'high');

    assert.dom('[data-test-kanban-card="t-1"]').exists();

    assert.dom('[data-test-kanban-card="t-3"]').doesNotExist();

    assert.dom('[data-test-kanban-priority-filter]').hasValue('high');

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });
  });
  test('it filters assigned and unassigned Kanban tasks', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-assignee-filter]', 'user:u-3');

    assert.dom('[data-test-kanban-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();
    assert.dom('[data-test-kanban-card="t-4"]').exists();

    await select('[data-test-kanban-assignee-filter]', 'unassigned');

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });
  });
  test('it filters Kanban tasks assigned to the current user', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    await select('[data-test-kanban-assignee-filter]', 'me');

    assert.dom('[data-test-kanban-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();
    assert.dom('[data-test-kanban-card="t-4"]').exists();

    assert.dom('[data-test-kanban-card="t-1"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-2"]').doesNotExist();
  });
  test('it combines Kanban filters and restores the board when filters are reset', async function (assert) {
    await visit('/kanban');

    assert.dom('[data-test-reset-kanban-filters]').doesNotExist();

    await select('[data-test-kanban-project-filter]', 'p-1');

    await select('[data-test-kanban-assignee-filter]', 'user:u-3');

    await fillIn('[data-test-kanban-search]', 'Kanban');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();

    await fillIn('[data-test-kanban-search]', 'unmatched-search-value');

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });

    await click('[data-test-reset-kanban-filters]');

    assert.dom('[data-test-kanban-search]').hasValue('');

    assert.dom('[data-test-kanban-project-filter]').hasValue('');

    assert.dom('[data-test-kanban-assignee-filter]').hasValue('');

    assert.dom('[data-test-kanban-priority-filter]').hasValue('');

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-reset-kanban-filters]').doesNotExist();
  });
});
