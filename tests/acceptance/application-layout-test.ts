import { module, test } from 'qunit';
import { visit, currentURL } from '@ember/test-helpers';
import { setupApplicationTest } from 'taskflow/tests/helpers';
import MockApiService from 'taskflow/tests/helpers/mock-api';
import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

module('Acceptance | application layout', function (hooks) {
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

  test('it renders the application layout', async function (assert) {
    await visit('/');

    assert.strictEqual(currentURL(), '/');

    assert.dom('[data-test-app-shell]').exists();
    assert.dom('[data-test-sidebar]').exists();
    assert.dom('[data-test-header]').exists();
    assert.dom('[data-test-main-content]').exists();

    assert.dom('[data-test-page-title]').hasText('Dashboard');
  });

  test('it renders the projects route', async function (assert) {
    await visit('/projects');

    assert.strictEqual(currentURL(), '/projects');

    assert.dom('[data-test-page-title]').hasText('Projects');

    assert.dom('[data-test-nav="projects"]').hasClass('active');
  });

  test('it renders the tasks route', async function (assert) {
    await visit('/tasks');

    assert.strictEqual(currentURL(), '/tasks');

    assert.dom('[data-test-page-title]').hasText('Tasks');
  });

  test('it renders the settings route', async function (assert) {
    await visit('/settings');

    assert.strictEqual(currentURL(), '/settings');

    assert.dom('[data-test-page-title]').hasText('Settings');
  });

  test('it renders all navigation links', async function (assert) {
    await visit('/');

    assert.dom('[data-test-nav]').exists({ count: 9 });
  });
});
