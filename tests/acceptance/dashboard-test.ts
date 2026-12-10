import { module, test } from 'qunit';
import { visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'taskflow/tests/helpers';
import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import MockApiService, {
  FailingApiService,
  EmptyApiService,
} from 'taskflow/tests/helpers/mock-api';

module('Acceptance | dashboard', function (hooks) {
  setupApplicationTest(hooks);
  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it displays dashboard statistics', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/');

    assert.dom('[data-test-total-projects]').hasText('2');
    assert.dom('[data-test-total-tasks]').hasText('4');
    assert.dom('[data-test-completed-tasks]').hasText('1');
    assert.dom('[data-test-overdue-tasks]').hasText('1');
    assert.dom('[data-test-active-members]').hasText('3');

    assert.dom('[data-test-project-progress]').exists({ count: 2 });

    assert
      .dom('[data-test-project-progress="p-1"] progress')
      .hasAttribute('value', '33');
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/');

    assert.dom('[data-test-dashboard-error]').exists();
    assert.dom('[data-test-total-projects]').doesNotExist();
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/');

    assert.dom('[data-test-total-projects]').hasText('0');
    assert.dom('[data-test-total-tasks]').hasText('0');
    assert.dom('[data-test-project-progress]').doesNotExist();
    assert.dom('[data-test-dashboard-error]').doesNotExist();
  });
});
