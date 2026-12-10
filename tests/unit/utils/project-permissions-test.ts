import { module, test } from 'qunit';

import {
  canPerformProjectAction,
  isProjectLifecycleStatusAllowed,
  type ProjectAction,
} from 'taskflow/utils/project-permissions';

import type { ProjectStatus } from 'taskflow/types/entities';

const operations: ProjectAction[] = [
  'view',
  'create',
  'edit',
  'archive',
  'restore',
  'delete',
];

module('Unit | Utility | project permissions', function () {
  test('admin can perform all project operations', function (assert) {
    for (const operation of operations) {
      assert.true(
        canPerformProjectAction('admin', operation),
        `Admin can ${operation}`,
      );
    }
  });

  test('manager can manage projects except permanent deletion', function (assert) {
    for (const operation of operations) {
      assert.strictEqual(
        canPerformProjectAction('manager', operation),
        operation !== 'delete',
        `Manager permission: ${operation}`,
      );
    }
  });

  test('member can only view projects', function (assert) {
    for (const operation of operations) {
      assert.strictEqual(
        canPerformProjectAction('member', operation),
        operation === 'view',
        `Member permission: ${operation}`,
      );
    }
  });

  test('guest cannot perform project operations', function (assert) {
    for (const operation of operations) {
      assert.false(canPerformProjectAction(null, operation));

      assert.false(canPerformProjectAction(undefined, operation));
    }
  });

  test('non-archived projects can only be archived through lifecycle actions', function (assert) {
    const statuses: ProjectStatus[] = [
      'planning',
      'active',
      'on-hold',
      'completed',
    ];

    for (const status of statuses) {
      assert.true(isProjectLifecycleStatusAllowed(status, 'archive'));

      assert.false(isProjectLifecycleStatusAllowed(status, 'restore'));

      assert.false(isProjectLifecycleStatusAllowed(status, 'delete'));
    }
  });

  test('archived projects can be restored or deleted', function (assert) {
    assert.false(isProjectLifecycleStatusAllowed('archived', 'archive'));

    assert.true(isProjectLifecycleStatusAllowed('archived', 'restore'));

    assert.true(isProjectLifecycleStatusAllowed('archived', 'delete'));
  });
});
