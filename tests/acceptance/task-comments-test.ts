import { module, test } from 'qunit';

import { visit, click, fillIn } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService from 'taskflow/tests/helpers/mock-api';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

import type {
  Comment,
  CreatePayload,
  UpdatePayload,
  EntityMap,
  ResourceName,
} from 'taskflow/types/entities';

class TaskCommentsApi extends MockApiService {
  private commentRecords = new Map<string, Comment>([
    [
      'c-admin',
      {
        id: 'c-admin',
        taskId: 't-1',
        authorId: 'u-1',
        body: 'Admin comment',
        createdAt: '2026-12-01T09:00:00Z',
        updatedAt: '2026-12-01T09:00:00Z',
      },
    ],
    [
      'c-member',
      {
        id: 'c-member',
        taskId: 't-1',
        authorId: 'u-3',
        body: 'Member comment',
        createdAt: '2026-12-02T09:00:00Z',
        updatedAt: '2026-12-02T09:00:00Z',
      },
    ],
    [
      'c-other',
      {
        id: 'c-other',
        taskId: 't-2',
        authorId: 'u-2',
        body: 'Unrelated comment',
        createdAt: '2026-12-03T09:00:00Z',
        updatedAt: '2026-12-03T09:00:00Z',
      },
    ],
  ]);

  private deletedRecords = new Map<ResourceName, Set<string>>();

  private nextCommentId = 1;

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const additions: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      comments: [...this.commentRecords.values()],

      notifications: [
        {
          id: 'comment-n-1',
          userId: 'u-1',
          type: 'comment-added',
          entityType: 'comment',
          entityId: 'c-member',
          read: false,
          createdAt: '2026-12-02T09:00:00Z',
        },
        {
          id: 'comment-n-2',
          userId: 'u-2',
          type: 'comment-added',
          entityType: 'comment',
          entityId: 'c-other',
          read: false,
          createdAt: '2026-12-03T09:00:00Z',
        },
      ],

      activityLogs: [
        {
          id: 'comment-a-1',
          userId: 'u-3',
          projectId: 'p-1',
          action: 'created',
          entityType: 'comment',
          entityId: 'c-member',
          createdAt: '2026-12-02T09:00:00Z',
        },
        {
          id: 'comment-a-2',
          userId: 'u-2',
          projectId: 'p-1',
          action: 'created',
          entityType: 'comment',
          entityId: 'c-other',
          createdAt: '2026-12-03T09:00:00Z',
        },
      ],
    };

    const additionalRecords: EntityMap[K][] = additions[resource] ?? [];

    return [...records, ...additionalRecords].filter(
      (record) => !this.deletedRecords.get(resource)?.has(record.id),
    );
  }

  createRecord(
    resource: ResourceName,
    payload: CreatePayload<'comments'>,
  ): Promise<Comment> {
    if (resource !== 'comments') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    const comment: Comment = {
      ...payload,
      id: `c-new-${this.nextCommentId++}`,
    };

    this.commentRecords.set(comment.id, comment);

    return Promise.resolve(comment);
  }

  updateRecord(
    resource: ResourceName,
    id: string,
    payload: UpdatePayload<'comments'>,
  ): Promise<Comment> {
    const current = this.commentRecords.get(id);

    if (
      resource !== 'comments' ||
      !current ||
      this.deletedRecords.get(resource)?.has(id)
    ) {
      return Promise.reject(new Error('Comment not found'));
    }

    const updated: Comment = {
      ...current,
      ...payload,
    };

    this.commentRecords.set(id, updated);

    return Promise.resolve(updated);
  }

  deleteRecord(resource: ResourceName, id: string): Promise<void> {
    const deleted = new Set(this.deletedRecords.get(resource));

    deleted.add(id);

    this.deletedRecords.set(resource, deleted);

    return Promise.resolve();
  }
}

class FailingCommentCreationApi extends TaskCommentsApi {
  override createRecord(): Promise<Comment> {
    return Promise.reject(new Error('Comment creation failed'));
  }
}

class FailingCommentDeletionApi extends TaskCommentsApi {
  override deleteRecord(resource: ResourceName, id: string): Promise<void> {
    if (resource === 'activityLogs') {
      return Promise.reject(new Error('Activity deletion failed'));
    }

    return super.deleteRecord(resource, id);
  }
}

class ArchivedCommentApi extends TaskCommentsApi {
  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const projects = await super.findAll('projects');

    const replacements: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      projects: projects.map((project) => ({
        ...project,
        status: project.id === 'p-1' ? 'archived' : project.status,
      })),
    };

    const result: EntityMap[K][] = replacements[resource] ?? records;

    return result;
  }
}

module('Acceptance | task comments', function (hooks) {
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

    this.owner.register('service:api', TaskCommentsApi);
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

  test('it allows members to create comments', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/tasks/t-1');

    await fillIn('[data-test-comment-body]', '  Task is ready for review.  ');

    await click('[data-test-comment-submit]');

    assert
      .dom('[data-test-task-details-comment="c-new-1"]')
      .includesText('Task is ready for review.');

    assert.dom('[data-test-task-details-comment-count]').hasText('3');

    assert.dom('[data-test-comment-body]').hasValue('');

    assert.dom('[data-test-task-comment-success]').exists();

    const api = this.owner.lookup('service:api');

    const comments = await api.findAll('comments');

    const created = comments.find((comment) => comment.id === 'c-new-1');

    assert.strictEqual(created?.taskId, 't-1');
    assert.strictEqual(created?.authorId, 'u-3');
    assert.strictEqual(created?.body, 'Task is ready for review.');
  });

  test('it validates empty comments', async function (assert) {
    await visit('/tasks/t-1');

    await fillIn('[data-test-comment-body]', '   ');

    await click('[data-test-comment-submit]');

    assert
      .dom('[data-test-task-comment-error]')
      .includesText('Enter a comment between');

    assert.dom('[data-test-task-details-comment-count]').hasText('2');

    assert.dom('[data-test-task-details-comment="c-new-1"]').doesNotExist();
  });

  test('it edits own comments without changing ownership', async function (assert) {
    await visit('/tasks/t-1');

    const api = this.owner.lookup('service:api');

    const original = (await api.findAll('comments')).find(
      (comment) => comment.id === 'c-admin',
    );

    await click('[data-test-edit-comment="c-admin"]');

    assert.dom('[data-test-comment-body]').hasValue('Admin comment');

    await fillIn('[data-test-comment-body]', 'Updated admin comment');

    await click('[data-test-comment-submit]');

    assert
      .dom('[data-test-task-details-comment="c-admin"]')
      .includesText('Updated admin comment');

    const updated = (await api.findAll('comments')).find(
      (comment) => comment.id === 'c-admin',
    );

    assert.strictEqual(updated?.body, 'Updated admin comment');
    assert.strictEqual(updated?.authorId, original?.authorId);
    assert.strictEqual(updated?.taskId, original?.taskId);
    assert.strictEqual(updated?.createdAt, original?.createdAt);

    assert.dom('[data-test-task-details-comment-count]').hasText('2');
  });

  test('it enforces comment ownership for members', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/tasks/t-1');

    assert.dom('[data-test-edit-comment="c-admin"]').doesNotExist();

    assert.dom('[data-test-delete-comment="c-admin"]').doesNotExist();

    assert.dom('[data-test-edit-comment="c-member"]').exists();

    assert.dom('[data-test-delete-comment="c-member"]').exists();

    await click('[data-test-edit-comment="c-member"]');

    await fillIn('[data-test-comment-body]', 'Unsaved comment');

    await click('[data-test-comment-cancel]');

    assert
      .dom('[data-test-task-details-comment="c-member"]')
      .includesText('Member comment');
  });

  test('it allows admins to delete other users comments and dependencies', async function (assert) {
    await visit('/tasks/t-1');

    assert.dom('[data-test-edit-comment="c-member"]').doesNotExist();

    await click('[data-test-delete-comment="c-member"]');

    await click('[data-test-comment-delete-confirm]');

    assert.dom('[data-test-comment-delete-preview]').exists();

    assert.dom('[data-test-comment-delete-total]').hasText('3');

    assert.dom('[data-test-task-details-comment="c-member"]').exists();

    await click('[data-test-comment-delete-confirm]');

    assert.dom('[data-test-task-details-comment="c-member"]').doesNotExist();

    assert.dom('[data-test-task-details-comment="c-admin"]').exists();

    assert
      .dom('[data-test-task-details-activity="comment-a-1"]')
      .doesNotExist();

    assert.dom('[data-test-task-details-comment-count]').hasText('1');

    const api = this.owner.lookup('service:api');

    const [comments, notifications, logs, tasks, projects] = await Promise.all([
      api.findAll('comments'),
      api.findAll('notifications'),
      api.findAll('activityLogs'),
      api.findAll('tasks'),
      api.findAll('projects'),
    ]);

    assert.false(comments.some((comment) => comment.id === 'c-member'));

    assert.false(notifications.some((item) => item.id === 'comment-n-1'));

    assert.false(logs.some((item) => item.id === 'comment-a-1'));

    assert.true(comments.some((comment) => comment.id === 'c-other'));

    assert.true(notifications.some((item) => item.id === 'comment-n-2'));

    assert.true(logs.some((item) => item.id === 'comment-a-2'));

    assert.true(tasks.some((task) => task.id === 't-1'));

    assert.true(projects.some((project) => project.id === 'p-1'));
  });

  test('it requires confirmation again when comment dependencies change', async function (assert) {
    await visit('/tasks/t-1');

    await click('[data-test-delete-comment="c-member"]');
    await click('[data-test-comment-delete-confirm]');

    assert.dom('[data-test-comment-delete-total]').hasText('3');

    const api = this.owner.lookup('service:api');

    await api.deleteRecord('notifications', 'comment-n-1');

    await click('[data-test-comment-delete-confirm]');

    assert.dom('[data-test-comment-delete-total]').hasText('2');

    assert
      .dom('[data-test-task-comment-error]')
      .includesText('Related records have changed.');

    assert.dom('[data-test-task-details-comment="c-member"]').exists();

    await click('[data-test-comment-delete-cancel]');

    assert.dom('[data-test-task-comment-delete-form]').doesNotExist();

    assert.dom('[data-test-task-details-comment="c-member"]').exists();

    const logs = await api.findAll('activityLogs');

    assert.true(logs.some((item) => item.id === 'comment-a-1'));
  });

  test('it handles comment creation errors without losing the draft', async function (assert) {
    this.owner.register('service:api', FailingCommentCreationApi);

    await visit('/tasks/t-1');

    await fillIn('[data-test-comment-body]', 'Unsaved comment');

    await click('[data-test-comment-submit]');

    assert
      .dom('[data-test-task-comment-error]')
      .hasText('Unable to save the comment.');

    assert.dom('[data-test-comment-body]').hasValue('Unsaved comment');

    assert.dom('[data-test-task-details-comment-count]').hasText('2');
  });

  test('it stops comment cascade deletion when a dependency deletion fails', async function (assert) {
    this.owner.register('service:api', FailingCommentDeletionApi);

    await visit('/tasks/t-1');

    await click('[data-test-delete-comment="c-member"]');

    await click('[data-test-comment-delete-confirm]');
    await click('[data-test-comment-delete-confirm]');

    assert
      .dom('[data-test-task-comment-error]')
      .includesText('Deletion was interrupted.');

    assert.dom('[data-test-task-details-comment="c-member"]').exists();

    assert.dom('[data-test-comment-delete-confirm]').isDisabled();

    const api = this.owner.lookup('service:api');

    const comments = await api.findAll('comments');

    assert.true(comments.some((comment) => comment.id === 'c-member'));
  });

  test('it makes comments read-only in archived projects', async function (assert) {
    this.owner.register('service:api', ArchivedCommentApi);

    await visit('/tasks/t-1');

    assert.dom('[data-test-task-details-comment]').exists({ count: 2 });

    assert.dom('[data-test-task-comment-form]').doesNotExist();

    assert.dom('[data-test-edit-comment]').doesNotExist();

    assert.dom('[data-test-delete-comment]').doesNotExist();
  });
});
