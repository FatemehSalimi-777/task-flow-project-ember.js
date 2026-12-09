import { module, test } from 'qunit';
import { setupTest } from 'taskflow/tests/helpers';

import { THEME_STORAGE_KEY, SYSTEM_THEME_QUERY } from 'taskflow/types/theme';

module('Unit | Service | theme', function (hooks) {
  setupTest(hooks);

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

  test('it initializes with system preference', function (assert) {
    const service = this.owner.lookup('service:theme');

    assert.strictEqual(service.preference, 'system');

    assert.strictEqual(
      service.resolvedTheme,
      window.matchMedia(SYSTEM_THEME_QUERY).matches ? 'dark' : 'light',
    );
  });

  test('it applies dark theme', function (assert) {
    const service = this.owner.lookup('service:theme');

    service.setTheme('dark');

    assert.strictEqual(service.preference, 'dark');
    assert.true(service.isDark);

    assert.strictEqual(document.documentElement.dataset.theme, 'dark');
  });

  test('it applies light theme', function (assert) {
    const service = this.owner.lookup('service:theme');

    service.setTheme('dark');
    service.setTheme('light');

    assert.strictEqual(service.resolvedTheme, 'light');
    assert.false(service.isDark);

    assert.strictEqual(document.documentElement.dataset.theme, 'light');
  });

  test('it persists theme preference', function (assert) {
    const service = this.owner.lookup('service:theme');

    service.setTheme('dark');

    assert.strictEqual(localStorage.getItem(THEME_STORAGE_KEY), 'dark');
  });

  test('it restores a saved preference', function (assert) {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const service = this.owner.lookup('service:theme');

    assert.strictEqual(service.preference, 'dark');
    assert.strictEqual(service.resolvedTheme, 'dark');
  });

  test('it handles invalid stored values', function (assert) {
    localStorage.setItem(THEME_STORAGE_KEY, 'invalid');

    const service = this.owner.lookup('service:theme');

    assert.strictEqual(service.preference, 'system');
  });

  test('it toggles between light and dark', function (assert) {
    const service = this.owner.lookup('service:theme');

    service.setTheme('light');
    service.toggleTheme();

    assert.strictEqual(service.resolvedTheme, 'dark');

    service.toggleTheme();

    assert.strictEqual(service.resolvedTheme, 'light');
  });

  test('it switches back to system preference', function (assert) {
    const service = this.owner.lookup('service:theme');

    service.setTheme('dark');
    service.setTheme('system');

    assert.strictEqual(service.preference, 'system');

    assert.strictEqual(
      service.resolvedTheme,
      window.matchMedia(SYSTEM_THEME_QUERY).matches ? 'dark' : 'light',
    );
  });
});
