import { module, test } from 'qunit';

import { visit, fillIn, select, click, currentURL } from '@ember/test-helpers';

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
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

module('Acceptance | tasks', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;
  let previousLocale: string | null;
  let previousLang: string;
  let previousDirection: string;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    previousLocale = localStorage.getItem(LOCALE_STORAGE_KEY);

    previousLang = document.documentElement.lang;
    previousDirection = document.documentElement.dir;

    localStorage.removeItem(LOCALE_STORAGE_KEY);
  });

  hooks.afterEach(function () {
    restoreSession();

    if (previousLocale === null) {
      localStorage.removeItem(LOCALE_STORAGE_KEY);
    } else {
      localStorage.setItem(LOCALE_STORAGE_KEY, previousLocale);
    }

    document.documentElement.lang = previousLang;
    document.documentElement.dir = previousDirection;
  });

  test('it displays tasks from the API', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.dom('[data-test-page-title]').hasText('Tasks');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-title]')
      .hasText('Configure application');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-project]')
      .hasText('TaskFlow Platform');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-assignee]')
      .hasText('Sara Ahmadi');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-status]')
      .hasText('Completed');

    assert.dom('[data-test-task-count]').hasText('4 tasks');
  });

  test('it searches tasks by title and tags', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await fillIn('[data-test-task-search]', 'KANBAN');

    assert.dom('[data-test-task-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();

    await fillIn('[data-test-task-search]', 'frontend');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-1"]').exists();
    assert.dom('[data-test-task-card="t-2"]').exists();
  });

  test('it combines project status and priority filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    assert.dom('[data-test-task-card]').exists({
      count: 3,
    });

    await select('[data-test-task-status-filter]', 'todo');

    assert.dom('[data-test-task-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();

    await select('[data-test-task-priority-filter]', 'medium');

    assert.dom('[data-test-task-card="t-3"]').exists();

    await select('[data-test-task-priority-filter]', 'high');

    assert.dom('[data-test-tasks-empty]').exists();
    assert.dom('[data-test-task-card]').doesNotExist();
  });

  test('it filters by assignee and resets all filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-task-assignee-filter]', 'user:u-3');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();
    assert.dom('[data-test-task-card="t-4"]').exists();

    await select('[data-test-task-assignee-filter]', 'unassigned');

    assert.dom('[data-test-tasks-empty]').exists();

    await click('[data-test-reset-task-filters]');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-task-assignee-filter]').hasValue('');

    assert.dom('[data-test-task-search]').hasValue('');
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/tasks');

    assert.dom('[data-test-tasks-empty]').exists();

    assert.dom('[data-test-task-card]').doesNotExist();

    assert.dom('[data-test-tasks-error]').doesNotExist();
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/tasks');

    assert.dom('[data-test-tasks-error]').exists();

    assert.dom('[data-test-task-card]').doesNotExist();
  });

  test('it supports Persian translations and RTL', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-page-title]').hasText('وظایف');

    assert
      .dom('[data-test-task-project-filter] option[value=""]')
      .hasText('همه پروژه‌ها');

    assert
      .dom('[data-test-task-status-filter] option[value=""]')
      .hasText('همه وضعیت‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });

  test('it allows members to view tasks', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.strictEqual(currentURL(), '/tasks');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it redirects guests to login', async function (assert) {
    localStorage.removeItem(SESSION_STORAGE_KEY);

    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-task-list]').doesNotExist();
  });
});
