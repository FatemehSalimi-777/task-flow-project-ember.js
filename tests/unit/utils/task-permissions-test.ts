import { module, test } from 'qunit';

import type { Comment, Project, UserRole } from 'taskflow/types/entities';

import type { SessionUser } from 'taskflow/types/session';

import { ADMIN_USER, MEMBER_USER } from 'taskflow/tests/helpers/mock-session';

import {
  canPerformTaskAction,
  canPerformTaskActionInProject,
  canPerformCommentAction,
  isTaskProjectWritable,
  type TaskAction,
} from 'taskflow/utils/task-permissions';

const MANAGER_USER: SessionUser = {
  id: 'u-2',
  name: 'Ali Mohammadi',
  email: 'ali@example.com',
  role: 'manager',
};

const ACTIVE_PROJECT: Project = {
  id: 'p-1',
  name: 'TaskFlow Platform',
  description: 'Permission test project',
  status: 'active',
  priority: 'high',
  color: '#6366f1',
  ownerId: 'u-1',
  teamId: 'team-1',
  memberIds: ['u-1', 'u-2', 'u-3'],
  startDate: null,
  dueDate: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

const ARCHIVED_PROJECT: Project = {
  ...ACTIVE_PROJECT,
  status: 'archived',
};

const MEMBER_COMMENT: Comment = {
  id: 'c-1',
  taskId: 't-1',
  authorId: 'u-3',
  body: 'Permission test comment',
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

const TASK_ACTIONS: TaskAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'assign',
  'workflow',
];

const ROLES: UserRole[] = ['admin', 'manager', 'member'];

module('Unit | Utility | task-permissions', function () {
  test('it enforces the task permission matrix', function (assert) {
    const expected: Record<UserRole, readonly TaskAction[]> = {
      admin: TASK_ACTIONS,

      manager: ['view', 'create', 'edit', 'assign', 'workflow'],

      member: ['view'],
    };

    for (const role of ROLES) {
      for (const operation of TASK_ACTIONS) {
        assert.strictEqual(
          canPerformTaskAction(role, operation),
          expected[role].includes(operation),
          `${role}: ${operation}`,
        );
      }
    }
  });

  test('it denies all task actions for unauthenticated users', function (assert) {
    for (const operation of TASK_ACTIONS) {
      assert.false(canPerformTaskAction(null, operation));

      assert.false(canPerformTaskAction(undefined, operation));

      assert.false(
        canPerformTaskActionInProject(null, operation, ACTIVE_PROJECT),
      );
    }
  });

  test('it prevents task mutations in archived or missing projects', function (assert) {
    assert.true(isTaskProjectWritable(ACTIVE_PROJECT));

    assert.false(isTaskProjectWritable(ARCHIVED_PROJECT));

    assert.false(isTaskProjectWritable(null));

    assert.false(isTaskProjectWritable(undefined));

    for (const role of ROLES) {
      for (const operation of TASK_ACTIONS) {
        assert.strictEqual(
          canPerformTaskActionInProject(role, operation, ACTIVE_PROJECT),
          canPerformTaskAction(role, operation),
        );

        assert.strictEqual(
          canPerformTaskActionInProject(role, operation, ARCHIVED_PROJECT),
          operation === 'view',
        );

        assert.strictEqual(
          canPerformTaskActionInProject(role, operation, null),
          operation === 'view',
        );
      }
    }
  });

  test('it allows authenticated users to create comments in writable projects', function (assert) {
    const users = [ADMIN_USER, MANAGER_USER, MEMBER_USER];

    for (const user of users) {
      assert.true(canPerformCommentAction(user, 'create', ACTIVE_PROJECT));

      assert.false(canPerformCommentAction(user, 'create', ARCHIVED_PROJECT));

      assert.false(canPerformCommentAction(user, 'create', null));
    }

    assert.false(canPerformCommentAction(null, 'create', ACTIVE_PROJECT));
  });

  test('it only allows comment authors to edit their comments', function (assert) {
    assert.true(
      canPerformCommentAction(
        MEMBER_USER,
        'edit',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(
        ADMIN_USER,
        'edit',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(
        MANAGER_USER,
        'edit',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(
        MEMBER_USER,
        'edit',
        ARCHIVED_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(canPerformCommentAction(MEMBER_USER, 'edit', ACTIVE_PROJECT));
  });

  test('it allows comment authors and admins to delete comments', function (assert) {
    assert.true(
      canPerformCommentAction(
        MEMBER_USER,
        'delete',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.true(
      canPerformCommentAction(
        ADMIN_USER,
        'delete',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(
        MANAGER_USER,
        'delete',
        ACTIVE_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(
        ADMIN_USER,
        'delete',
        ARCHIVED_PROJECT,
        MEMBER_COMMENT,
      ),
    );

    assert.false(
      canPerformCommentAction(ADMIN_USER, 'delete', null, MEMBER_COMMENT),
    );

    assert.false(canPerformCommentAction(ADMIN_USER, 'delete', ACTIVE_PROJECT));

    assert.false(
      canPerformCommentAction(null, 'delete', ACTIVE_PROJECT, MEMBER_COMMENT),
    );
  });
});
