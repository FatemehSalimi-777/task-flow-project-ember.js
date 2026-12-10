import { module, test } from 'qunit';

import { visit, click, currentURL } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

module('Acceptance | project details', function (hooks) {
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

    this.owner.register('service:api', MockApiService);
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

  test('it opens project details from the project list', async function (assert) {
    await visit('/projects');

    await click('[data-test-view-project="p-1"]');

    assert.strictEqual(currentURL(), '/projects/p-1');

    assert.dom('[data-test-project-details-name]').hasText('TaskFlow Platform');

    assert.dom('[data-test-details-owner]').hasText('Sara Ahmadi');

    assert.dom('[data-test-details-progress]').hasAttribute('value', '33');

    assert.dom('[data-test-details-task]').exists({ count: 3 });

    assert.dom('[data-test-details-member]').exists({ count: 3 });

    assert.dom('[data-test-details-activity="a-1"]').exists();

    await click('[data-test-project-details-back]');

    assert.strictEqual(currentURL(), '/projects');

    assert.dom('[data-test-project-card]').exists({ count: 2 });
  });

  test('it only displays records belonging to the selected project', async function (assert) {
    await visit('/projects/p-2');

    assert.dom('[data-test-project-details-name]').hasText('Website Redesign');

    assert.dom('[data-test-details-task]').exists({ count: 1 });

    assert.dom('[data-test-details-task="t-4"]').exists();

    assert.dom('[data-test-details-task="t-1"]').doesNotExist();

    assert.dom('[data-test-details-activity="a-1"]').doesNotExist();

    assert.dom('[data-test-details-progress]').hasAttribute('value', '0');
  });

  test('it handles a missing project', async function (assert) {
    await visit('/projects/invalid-project');

    assert
      .dom('[data-test-project-details-error]')
      .hasText('Project not found.');

    assert.dom('[data-test-project-details]').doesNotExist();
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/projects/p-1');

    assert
      .dom('[data-test-project-details-error]')
      .hasText('Unable to load project details.');
  });

  test('it allows members to view project details', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/projects/p-1');

    assert.strictEqual(currentURL(), '/projects/p-1');

    assert.dom('[data-test-project-details]').exists();
  });

  test('it redirects unauthenticated users to login', async function (assert) {
    localStorage.removeItem(SESSION_STORAGE_KEY);

    await visit('/projects/p-1');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-project-details]').doesNotExist();
  });

  test('it supports Persian project details', async function (assert) {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'fa-ir');

    await visit('/projects/p-1');

    assert
      .dom('[data-test-project-details-back]')
      .hasText('بازگشت به پروژه‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });
});
