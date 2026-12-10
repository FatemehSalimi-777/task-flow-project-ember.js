import { module, test } from 'qunit';
import { visit, select } from '@ember/test-helpers';
import { setupApplicationTest } from 'taskflow/tests/helpers';
import MockApiService from 'taskflow/tests/helpers/mock-api';
import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

module('Acceptance | localization', function (hooks) {
  setupApplicationTest(hooks);
  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);
  });

  hooks.afterEach(function () {
    restoreSession();
  });
  hooks.beforeEach(function () {
    this.owner.register('service:api', MockApiService);
  });

  let previousLocale: string | null;
  let previousLang: string;
  let previousDirection: string;

  hooks.beforeEach(function () {
    previousLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
    previousLang = document.documentElement.lang;
    previousDirection = document.documentElement.dir;

    localStorage.removeItem(LOCALE_STORAGE_KEY);
  });

  hooks.afterEach(function () {
    if (previousLocale === null) {
      localStorage.removeItem(LOCALE_STORAGE_KEY);
    } else {
      localStorage.setItem(LOCALE_STORAGE_KEY, previousLocale);
    }

    document.documentElement.lang = previousLang;
    document.documentElement.dir = previousDirection;
  });

  test('it uses English by default', async function (assert) {
    await visit('/');

    assert.dom('[data-test-page-title]').hasText('Dashboard');

    assert.strictEqual(document.documentElement.dir, 'ltr');
  });

  test('it switches to Persian', async function (assert) {
    await visit('/');

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-page-title]').hasText('داشبورد');

    assert.strictEqual(document.documentElement.dir, 'rtl');

    assert.strictEqual(document.documentElement.lang, 'fa-ir');

    assert.strictEqual(localStorage.getItem(LOCALE_STORAGE_KEY), 'fa-ir');
  });

  test('it restores the saved locale', async function (assert) {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'fa-ir');

    await visit('/');

    assert.dom('[data-test-language-select]').hasValue('fa-ir');

    assert.dom('[data-test-page-title]').hasText('داشبورد');
  });

  test('it preserves locale during navigation', async function (assert) {
    await visit('/');

    await select('[data-test-language-select]', 'fa-ir');

    await visit('/projects');

    assert.dom('[data-test-page-title]').hasText('پروژه‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });

  test('it switches back to English', async function (assert) {
    await visit('/');

    await select('[data-test-language-select]', 'fa-ir');
    await select('[data-test-language-select]', 'en-us');

    assert.dom('[data-test-page-title]').hasText('Dashboard');

    assert.strictEqual(document.documentElement.dir, 'ltr');
  });
});
