import { module, test } from 'qunit';

import { visit, fillIn, select, click } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

module('Acceptance | projects', function (hooks) {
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

  test('it displays projects from the API', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    assert.dom('[data-test-page-title]').hasText('Projects');

    assert.dom('[data-test-project-card]').exists({ count: 2 });

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('TaskFlow Platform');

    assert.dom('[data-test-project-card="p-1"]').includesText('Sara Ahmadi');

    assert
      .dom('[data-test-project-card="p-1"] [data-test-project-progress-bar]')
      .hasAttribute('value', '33');
  });

  test('it searches projects by name', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await fillIn('[data-test-project-search]', 'website');

    assert.dom('[data-test-project-card]').exists({ count: 1 });

    assert.dom('[data-test-project-card="p-2"]').exists();

    assert.dom('[data-test-project-card="p-1"]').doesNotExist();
  });

  test('it filters projects by priority', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-project-priority-filter]', 'high');

    assert.dom('[data-test-project-card]').exists({ count: 1 });

    assert.dom('[data-test-project-card="p-1"]').exists();
  });

  test('it filters projects by status and resets filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-project-status-filter]', 'archived');

    assert.dom('[data-test-projects-empty]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();

    await click('[data-test-reset-project-filters]');

    assert.dom('[data-test-project-card]').exists({ count: 2 });
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/projects');

    assert.dom('[data-test-projects-empty]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();

    assert.dom('[data-test-projects-error]').doesNotExist();
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/projects');

    assert.dom('[data-test-projects-error]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();
  });

  test('it translates projects and filters into Persian', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-page-title]').hasText('پروژه‌ها');

    assert
      .dom('[data-test-project-status-filter] option[value=""]')
      .hasText('همه وضعیت‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });
});
