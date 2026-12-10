import { module, test } from 'qunit';
import { visit, currentURL, fillIn, click } from '@ember/test-helpers';

import Service from '@ember/service';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { DEMO_PASSWORD, SESSION_STORAGE_KEY } from 'taskflow/types/session';

import type { ResourceName } from 'taskflow/types/entities';

class AuthenticationApi extends Service {
  findAll(resource: ResourceName) {
    if (resource === 'users') {
      return Promise.resolve([
        {
          ...ADMIN_USER,
          active: true,
          avatar: null,
        },
        {
          ...MEMBER_USER,
          active: true,
          avatar: null,
        },
      ]);
    }

    return Promise.resolve([]);
  }
}

module('Acceptance | authentication', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession();

    this.owner.register('service:api', AuthenticationApi);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it redirects guests to login', async function (assert) {
    await visit('/projects');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-login-form]').exists();
    assert.dom('[data-test-app-shell]').doesNotExist();
  });

  test('it authenticates a valid user', async function (assert) {
    await visit('/login');

    await fillIn('[data-test-login-email]', ADMIN_USER.email);

    await fillIn('[data-test-login-password]', DEMO_PASSWORD);

    await click('[data-test-login-submit]');

    assert.strictEqual(currentURL(), '/');

    assert.dom('[data-test-app-shell]').exists();

    assert.ok(localStorage.getItem(SESSION_STORAGE_KEY));
  });

  test('it rejects invalid credentials', async function (assert) {
    await visit('/login');

    await fillIn('[data-test-login-email]', ADMIN_USER.email);

    await fillIn('[data-test-login-password]', 'wrong-password');

    await click('[data-test-login-submit]');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-login-error]').exists();

    assert.strictEqual(localStorage.getItem(SESSION_STORAGE_KEY), null);
  });

  test('it restores an existing session', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ADMIN_USER));

    await visit('/');

    assert.strictEqual(currentURL(), '/');

    assert.dom('[data-test-user-menu]').exists();
  });

  test('it prevents authenticated users from visiting login', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ADMIN_USER));

    await visit('/login');

    assert.strictEqual(currentURL(), '/');
  });

  test('it logs out the current user', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ADMIN_USER));

    await visit('/');

    await click('[data-test-logout]');

    assert.strictEqual(currentURL(), '/login');

    assert.strictEqual(localStorage.getItem(SESSION_STORAGE_KEY), null);
  });

  test('it prevents members from accessing settings', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/settings');

    assert.strictEqual(currentURL(), '/forbidden');

    assert.dom('[data-test-forbidden]').exists();

    assert.dom('[data-test-nav="settings"]').doesNotExist();

    assert.dom('[data-test-nav="reports"]').doesNotExist();
  });

  test('it allows administrators to access settings', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ADMIN_USER));

    await visit('/settings');

    assert.strictEqual(currentURL(), '/settings');

    assert.dom('[data-test-nav="settings"]').exists();
  });
});
