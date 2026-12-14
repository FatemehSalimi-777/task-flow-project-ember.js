import { module, test } from 'qunit';
import { visit, currentURL, click, triggerKeyEvent } from '@ember/test-helpers';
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

    assert.dom('[data-test-nav]').exists({ count: 10 });
  });
  test('it toggles desktop sidebar collapse', async function (assert) {
    await visit('/');

    assert.dom('[data-test-sidebar-container]').hasClass('md:w-sidebar');

    assert
      .dom('[data-test-toggle-sidebar]')
      .hasAttribute('aria-expanded', 'true');

    await click('[data-test-toggle-sidebar]');

    assert
      .dom('[data-test-sidebar-container]')
      .hasClass('md:w-sidebar-collapsed');

    assert
      .dom('[data-test-toggle-sidebar]')
      .hasAttribute('aria-expanded', 'false');

    await click('[data-test-toggle-sidebar]');

    assert.dom('[data-test-sidebar-container]').hasClass('md:w-sidebar');
    assert.dom('[data-test-toggle-sidebar]').hasClass('hidden');
    assert.dom('[data-test-toggle-sidebar]').hasClass('md:inline-flex');

    assert.dom('[data-test-toggle-mobile]').hasClass('md:hidden');
  });
  test('it closes mobile navigation when Escape is pressed', async function (assert) {
    await visit('/');

    await click('[data-test-toggle-mobile]');

    assert.dom('[data-test-sidebar-backdrop]').exists();

    await triggerKeyEvent('[data-test-toggle-mobile]', 'keydown', 'Escape');

    assert.dom('[data-test-sidebar-backdrop]').doesNotExist();

    assert.dom('[data-test-sidebar-container]').hasClass('hidden');

    assert
      .dom('[data-test-toggle-mobile]')
      .hasAttribute('aria-expanded', 'false');
  });

  test('it toggles mobile navigation', async function (assert) {
    await visit('/');

    assert.dom('[data-test-sidebar-container]').hasClass('hidden');

    await click('[data-test-toggle-mobile]');

    assert.dom('[data-test-sidebar-container]').hasClass('flex');

    assert
      .dom('[data-test-toggle-mobile]')
      .hasAttribute('aria-expanded', 'true');

    await click('[data-test-toggle-mobile]');

    assert.dom('[data-test-sidebar-container]').hasClass('hidden');

    assert
      .dom('[data-test-toggle-mobile]')
      .hasAttribute('aria-expanded', 'false');
    assert.dom('[data-test-toggle-mobile]').hasClass('md:hidden');

    assert.dom('[data-test-toggle-sidebar]').hasClass('hidden');
    assert.dom('[data-test-toggle-sidebar]').hasClass('md:inline-flex');
  });
  test('it navigates to notifications from the sidebar', async function (assert) {
    await visit('/notifications');

    assert.strictEqual(currentURL(), '/notifications');

    assert.dom('[data-test-nav="notifications"]').hasClass('active');
  });
  test('it closes mobile navigation when the backdrop is clicked', async function (assert) {
    await visit('/');

    await click('[data-test-toggle-mobile]');

    assert.dom('[data-test-sidebar-backdrop]').exists();

    await click('[data-test-sidebar-backdrop]');

    assert.dom('[data-test-sidebar-backdrop]').doesNotExist();

    assert.dom('[data-test-sidebar-container]').hasClass('hidden');
  });
});
