import { module, test } from 'qunit';
import { visit, select } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';
import { THEME_STORAGE_KEY } from 'taskflow/types/theme';
import MockApiService from 'taskflow/tests/helpers/mock-api';
import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

module('Acceptance | theme management', function (hooks) {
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

  let previousPreference: string | null;
  let previousTheme: string | undefined;

  hooks.beforeEach(function () {
    previousPreference = localStorage.getItem(THEME_STORAGE_KEY);

    previousTheme = document.documentElement.dataset.theme;

    localStorage.removeItem(THEME_STORAGE_KEY);
  });

  hooks.afterEach(function () {
    if (previousPreference === null) {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, previousPreference);
    }

    if (previousTheme === undefined) {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = previousTheme;
    }
  });

  test('it changes theme from the header', async function (assert) {
    await visit('/');

    assert.dom('[data-test-theme-switcher]').exists();

    await select('[data-test-theme-select]', 'dark');

    assert.strictEqual(document.documentElement.dataset.theme, 'dark');

    assert.strictEqual(localStorage.getItem(THEME_STORAGE_KEY), 'dark');

    await select('[data-test-theme-select]', 'light');

    assert.strictEqual(document.documentElement.dataset.theme, 'light');
  });

  test('it keeps the selected theme during navigation', async function (assert) {
    await visit('/');

    await select('[data-test-theme-select]', 'dark');

    await visit('/projects');

    assert.strictEqual(document.documentElement.dataset.theme, 'dark');

    assert.dom('[data-test-theme-select]').hasValue('dark');
  });

  test('it displays the saved theme preference', async function (assert) {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    await visit('/');

    assert.dom('[data-test-theme-select]').hasValue('dark');

    assert.strictEqual(document.documentElement.dataset.theme, 'dark');
  });
});
