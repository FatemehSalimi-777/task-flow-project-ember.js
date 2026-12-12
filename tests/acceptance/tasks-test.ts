import { module, test } from 'qunit';

import { visit, fillIn, select, click, currentURL } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import type {
  Task,
  CreatePayload,
  UpdatePayload,
  EntityMap,
  ResourceName,
} from 'taskflow/types/entities';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

class TaskCreationApi extends MockApiService {
  createdTasks: Task[] = [];

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);
    const projects = await super.findAll('projects');

    const additions: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      tasks: this.createdTasks,

      projects: projects.slice(0, 1).map((project) => ({
        ...project,
        id: 'p-archived',
        name: 'Archived Project',
        status: 'archived',
      })),
    };

    return [...records, ...(additions[resource] ?? [])] as EntityMap[K][];
  }

  createRecord(
    resource: ResourceName,
    payload: CreatePayload<'tasks'>,
  ): Promise<Task> {
    if (resource !== 'tasks') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    const task: Task = {
      ...payload,
      id: `t-new-${this.createdTasks.length + 1}`,
    };

    this.createdTasks.push(task);

    return Promise.resolve(task);
  }
}

class FailingTaskCreationApi extends TaskCreationApi {
  override createRecord(): Promise<Task> {
    return Promise.reject(new Error('Create task failed'));
  }
}

async function fillTaskForm(): Promise<void> {
  await click('[data-test-new-task]');

  await fillIn('[data-test-new-task-title]', 'Implement notification system');

  await select('[data-test-new-task-project]', 'p-1');
}

class TaskEditingApi extends TaskCreationApi {
  private updatedTasks = new Map<string, Task>();

  lastUpdatePayload: UpdatePayload<'tasks'> | null = null;

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const updates: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      tasks: [...this.updatedTasks.values()],
    };

    return records.map(
      (record) =>
        updates[resource]?.find((item) => item.id === record.id) ?? record,
    );
  }

  async updateRecord(
    resource: ResourceName,
    id: string,
    payload: UpdatePayload<'tasks'>,
  ): Promise<Task> {
    if (resource !== 'tasks') {
      throw new Error('Unsupported resource');
    }

    // eslint-disable-next-line warp-drive/no-invalid-resource-types -- Mock API uses plural JSON Server resource names.
    const tasks = await this.findAll('tasks');

    const current = tasks.find((task) => task.id === id);

    if (!current) {
      throw new Error('Task not found');
    }

    this.lastUpdatePayload = payload;

    const updated: Task = {
      ...current,
      ...payload,
    };

    this.updatedTasks.set(id, updated);

    return updated;
  }
}

class FailingTaskEditingApi extends TaskEditingApi {
  override updateRecord(): Promise<Task> {
    return Promise.reject(new Error('Update task failed'));
  }
}

class TaskDeletionApi extends TaskEditingApi {
  private deletedRecords = new Map<ResourceName, Set<string>>();

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const additions: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      comments: [
        {
          id: 'delete-c-1',
          taskId: 't-1',
          authorId: 'u-1',
          body: 'Task comment',
          createdAt: '2026-12-01T09:00:00Z',
          updatedAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'delete-c-2',
          taskId: 't-2',
          authorId: 'u-2',
          body: 'Unrelated comment',
          createdAt: '2026-12-01T09:00:00Z',
          updatedAt: '2026-12-01T09:00:00Z',
        },
      ],

      notifications: [
        {
          id: 'delete-n-1',
          userId: 'u-1',
          type: 'task-assigned',
          entityType: 'task',
          entityId: 't-1',
          read: false,
          createdAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'delete-n-2',
          userId: 'u-2',
          type: 'comment-added',
          entityType: 'comment',
          entityId: 'delete-c-1',
          read: false,
          createdAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'delete-n-3',
          userId: 'u-2',
          type: 'task-assigned',
          entityType: 'task',
          entityId: 't-2',
          read: false,
          createdAt: '2026-12-01T09:00:00Z',
        },
      ],

      activityLogs: [
        {
          id: 'delete-a-1',
          userId: 'u-1',
          projectId: 'p-1',
          action: 'created',
          entityType: 'task',
          entityId: 't-1',
          createdAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'delete-a-2',
          userId: 'u-1',
          projectId: 'p-1',
          action: 'created',
          entityType: 'comment',
          entityId: 'delete-c-1',
          createdAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'delete-a-3',
          userId: 'u-2',
          projectId: 'p-1',
          action: 'created',
          entityType: 'task',
          entityId: 't-2',
          createdAt: '2026-12-01T09:00:00Z',
        },
      ],
    };

    const additionalRecords: EntityMap[K][] = additions[resource] ?? [];

    return [...records, ...additionalRecords].filter(
      (record) => !this.deletedRecords.get(resource)?.has(record.id),
    );
  }

  deleteRecord(resource: ResourceName, id: string): Promise<void> {
    const deleted = new Set(this.deletedRecords.get(resource));

    deleted.add(id);

    this.deletedRecords.set(resource, deleted);

    return Promise.resolve();
  }
}

class FailingTaskDeletionApi extends TaskDeletionApi {
  override deleteRecord(resource: ResourceName, id: string): Promise<void> {
    if (resource === 'comments') {
      return Promise.reject(new Error('Comment deletion failed'));
    }

    return super.deleteRecord(resource, id);
  }
}

module('Acceptance | tasks', function (hooks) {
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

  test('it displays tasks from the API', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.dom('[data-test-page-title]').hasText('Tasks');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-title]')
      .hasText('Configure application');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-project]')
      .hasText('TaskFlow Platform');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-assignee]')
      .hasText('Sara Ahmadi');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-status]')
      .hasText('Completed');

    assert.dom('[data-test-task-count]').hasText('4 tasks');
  });

  test('it searches tasks by title and tags', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await fillIn('[data-test-task-search]', 'KANBAN');

    assert.dom('[data-test-task-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();

    await fillIn('[data-test-task-search]', 'frontend');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-1"]').exists();
    assert.dom('[data-test-task-card="t-2"]').exists();
  });

  test('it combines project status and priority filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    assert.dom('[data-test-task-card]').exists({
      count: 3,
    });

    await select('[data-test-task-status-filter]', 'todo');

    assert.dom('[data-test-task-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();

    await select('[data-test-task-priority-filter]', 'medium');

    assert.dom('[data-test-task-card="t-3"]').exists();

    await select('[data-test-task-priority-filter]', 'high');

    assert.dom('[data-test-tasks-empty]').exists();
    assert.dom('[data-test-task-card]').doesNotExist();
  });

  test('it filters by assignee and resets all filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-task-assignee-filter]', 'user:u-3');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();
    assert.dom('[data-test-task-card="t-4"]').exists();

    await select('[data-test-task-assignee-filter]', 'unassigned');

    assert.dom('[data-test-tasks-empty]').exists();

    await click('[data-test-reset-task-filters]');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-task-assignee-filter]').hasValue('');

    assert.dom('[data-test-task-search]').hasValue('');
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/tasks');

    assert.dom('[data-test-tasks-empty]').exists();

    assert.dom('[data-test-task-card]').doesNotExist();

    assert.dom('[data-test-tasks-error]').doesNotExist();
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/tasks');

    assert.dom('[data-test-tasks-error]').exists();

    assert.dom('[data-test-task-card]').doesNotExist();
  });

  test('it supports Persian translations and RTL', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-page-title]').hasText('وظایف');

    assert
      .dom('[data-test-task-project-filter] option[value=""]')
      .hasText('همه پروژه‌ها');

    assert
      .dom('[data-test-task-status-filter] option[value=""]')
      .hasText('همه وضعیت‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });

  test('it allows members to view tasks', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.strictEqual(currentURL(), '/tasks');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it redirects guests to login', async function (assert) {
    localStorage.removeItem(SESSION_STORAGE_KEY);

    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-task-list]').doesNotExist();
  });
  test('it creates a task and preserves current filters', async function (assert) {
    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    await fillTaskForm();

    await select('[data-test-new-task-assignee]', 'u-2');

    await select('[data-test-new-task-priority]', 'high');

    await fillIn('[data-test-new-task-estimated-hours]', '8');

    await fillIn('[data-test-new-task-tags]', 'frontend, api، frontend');

    await fillIn('[data-test-new-task-due-date]', '2027-02-15');

    await click('[data-test-create-task-submit]');

    assert
      .dom('[data-test-task-card="t-new-1"]')
      .includesText('Implement notification system');

    assert.dom('[data-test-task-project-filter]').hasValue('p-1');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-task-create-success]').exists();

    assert.dom('[data-test-task-create-form]').doesNotExist();

    const api = this.owner.lookup('service:api');
    const tasks = await api.findAll('tasks');

    const created = tasks.find((task) => task.id === 't-new-1');

    assert.strictEqual(created?.projectId, 'p-1');
    assert.strictEqual(created?.assigneeId, 'u-2');
    assert.strictEqual(created?.reporterId, 'u-1');
    assert.strictEqual(created?.priority, 'high');
    assert.strictEqual(created?.estimatedHours, 8);
    assert.strictEqual(created?.status, 'todo');
    assert.strictEqual(created?.position, 2000);
    assert.strictEqual(created?.dueDate, '2027-02-15');

    assert.deepEqual(created?.tags, ['frontend', 'api']);
  });

  test('it creates an unassigned task with default values', async function (assert) {
    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');
    await fillTaskForm();

    await click('[data-test-create-task-submit]');

    const api = this.owner.lookup('service:api');
    const tasks = await api.findAll('tasks');

    const created = tasks.find((task) => task.id === 't-new-1');

    assert.strictEqual(created?.assigneeId, null);
    assert.strictEqual(created?.status, 'todo');
    assert.strictEqual(created?.priority, 'medium');
    assert.strictEqual(created?.estimatedHours, 0);
    assert.strictEqual(created?.dueDate, null);

    assert.dom('[data-test-task-card]').exists({
      count: 5,
    });

    assert.dom('[data-test-task-card="t-new-1"]').includesText('Unassigned');
  });

  test('it validates task title hours and tags', async function (assert) {
    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');
    await fillTaskForm();

    await fillIn('[data-test-new-task-title]', '');

    await click('[data-test-create-task-submit]');

    assert
      .dom('[data-test-task-create-error]')
      .includesText('Enter a task title');

    await fillIn('[data-test-new-task-title]', 'Valid task');

    await fillIn('[data-test-new-task-estimated-hours]', '-5');

    await click('[data-test-create-task-submit]');

    assert
      .dom('[data-test-task-create-error]')
      .includesText('Estimated hours must be');

    await fillIn('[data-test-new-task-estimated-hours]', '5');

    await fillIn('[data-test-new-task-tags]', '1,2,3,4,5,6,7,8,9,10,11');

    await click('[data-test-create-task-submit]');

    assert
      .dom('[data-test-task-create-error]')
      .includesText('Enter up to 10 tags');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it excludes archived projects and resets assignee when project changes', async function (assert) {
    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');
    await fillTaskForm();

    assert
      .dom('[data-test-new-task-project] option[value="p-archived"]')
      .doesNotExist();

    await select('[data-test-new-task-assignee]', 'u-1');

    await select('[data-test-new-task-project]', 'p-2');

    assert.dom('[data-test-new-task-assignee]').hasValue('');

    assert
      .dom('[data-test-new-task-assignee] option[value="u-1"]')
      .doesNotExist();

    await click('[data-test-cancel-task-create]');

    assert.dom('[data-test-task-create-form]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it handles task creation errors', async function (assert) {
    this.owner.register('service:api', FailingTaskCreationApi);

    await visit('/tasks');
    await fillTaskForm();

    await click('[data-test-create-task-submit]');

    assert
      .dom('[data-test-task-create-error]')
      .hasText('Unable to create the task.');

    assert
      .dom('[data-test-new-task-title]')
      .hasValue('Implement notification system');

    assert.dom('[data-test-task-create-form]').exists();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it prevents members from creating tasks', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');

    assert.dom('[data-test-new-task]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });

  test('it allows managers to create tasks', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', TaskCreationApi);

    await visit('/tasks');
    await fillTaskForm();

    await click('[data-test-create-task-submit]');

    assert.dom('[data-test-task-card="t-new-1"]').exists();

    const api = this.owner.lookup('service:api');
    const tasks = await api.findAll('tasks');

    const created = tasks.find((task) => task.id === 't-new-1');

    assert.strictEqual(created?.reporterId, 'u-2');
  });

  test('it disables task creation when no projects exist', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/tasks');

    await click('[data-test-new-task]');

    assert.dom('[data-test-create-task-submit]').isDisabled();

    assert
      .dom('[data-test-task-create-form]')
      .includesText('There are no available projects.');
  });
  test('it edits a task and preserves current filters', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    const api = this.owner.lookup('service:api');

    const original = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    await click('[data-test-edit-task="t-1"]');

    assert.dom('[data-test-edit-task-title]').hasValue('Configure application');

    assert.dom('[data-test-edit-task-project]').hasText('TaskFlow Platform');

    await fillIn(
      '[data-test-edit-task-title]',
      'Configure TaskFlow application',
    );

    await fillIn(
      '[data-test-edit-task-description]',
      'Updated task description',
    );

    await select('[data-test-edit-task-priority]', 'urgent');

    await select('[data-test-edit-task-assignee]', 'u-2');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-card="t-1"]')
      .includesText('Configure TaskFlow application');

    assert.dom('[data-test-task-card="t-1"]').includesText('Ali Mohammadi');

    assert.dom('[data-test-task-project-filter]').hasValue('p-1');

    assert.dom('[data-test-task-edit-form]').doesNotExist();

    assert.dom('[data-test-task-edit-success]').exists();

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(updated?.priority, 'urgent');
    assert.strictEqual(updated?.assigneeId, 'u-2');
    assert.strictEqual(updated?.projectId, original?.projectId);
    assert.strictEqual(updated?.reporterId, original?.reporterId);
    assert.strictEqual(updated?.createdAt, original?.createdAt);
    assert.strictEqual(updated?.position, original?.position);
  });
  test('it allows managers to change task status and position', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    const api = this.owner.lookup('service:api');

    const existingTasks = await api.findAll('tasks');

    const expectedPosition =
      existingTasks
        .filter(
          (task) =>
            task.id !== 't-3' &&
            task.projectId === 'p-1' &&
            task.status === 'completed',
        )
        .reduce((max, task) => Math.max(max, task.position), 0) + 1000;

    await click('[data-test-edit-task="t-3"]');

    await select('[data-test-edit-task-status]', 'completed');

    await click('[data-test-edit-task-submit]');

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.strictEqual(updated?.status, 'completed');

    assert.strictEqual(updated?.position, expectedPosition);

    assert
      .dom('[data-test-task-card="t-3"] [data-test-task-status]')
      .hasText('Completed');
  });
  test('it validates task edits and cancels without saving', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-edit-task="t-1"]');

    await fillIn('[data-test-edit-task-title]', '');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-edit-error]')
      .includesText('Enter a task title');

    await fillIn('[data-test-edit-task-title]', 'Unsaved title');

    await fillIn('[data-test-edit-task-estimated-hours]', '-5');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-edit-error]')
      .includesText('Estimated hours must be');

    await click('[data-test-cancel-task-edit]');

    assert.dom('[data-test-task-edit-form]').doesNotExist();

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-title]')
      .hasText('Configure application');

    const api = this.owner.lookup('service:api');

    const task = (await api.findAll('tasks')).find((item) => item.id === 't-1');

    assert.strictEqual(task?.title, 'Configure application');
  });
  test('it handles task update errors without losing form values', async function (assert) {
    this.owner.register('service:api', FailingTaskEditingApi);

    await visit('/tasks');

    await click('[data-test-edit-task="t-1"]');

    await fillIn('[data-test-edit-task-title]', 'Updated title');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-edit-error]')
      .hasText('Unable to update the task.');

    assert.dom('[data-test-edit-task-title]').hasValue('Updated title');

    assert.dom('[data-test-task-edit-form]').exists();

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-title]')
      .hasText('Configure application');
  });
  test('it prevents members from editing tasks', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    assert.dom('[data-test-edit-task]').doesNotExist();

    assert.dom('[data-test-task-edit-form]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });
  test('it edits newly created tasks without refreshing the page', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await fillTaskForm();

    await click('[data-test-create-task-submit]');

    assert.dom('[data-test-task-card="t-new-1"]').exists();

    await click('[data-test-edit-task="t-new-1"]');

    await fillIn('[data-test-edit-task-title]', 'Updated notification system');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-card="t-new-1"] [data-test-task-title]')
      .hasText('Updated notification system');

    assert.dom('[data-test-task-card]').exists({
      count: 5,
    });

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    assert.strictEqual(tasks.filter((task) => task.id === 't-new-1').length, 1);
  });
  test('it prevents overwriting an externally updated task', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-edit-task="t-1"]');

    const api = this.owner.lookup('service:api');

    await api.updateRecord('tasks', 't-1', {
      title: 'Externally updated task',
      updatedAt: '2030-01-01T10:00:00Z',
    });

    await fillIn('[data-test-edit-task-title]', 'Local edited title');

    await click('[data-test-edit-task-submit]');

    assert
      .dom('[data-test-task-edit-error]')
      .includesText('This task has changed.');

    assert.dom('[data-test-task-edit-form]').exists();

    const task = (await api.findAll('tasks')).find((item) => item.id === 't-1');

    assert.strictEqual(task?.title, 'Externally updated task');
  });
  test('it deletes a task and its related records while preserving filters', async function (assert) {
    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    await click('[data-test-delete-task="t-1"]');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-delete-preview]').exists();

    assert.dom('[data-test-task-delete-total]').hasText('6');

    assert.dom('[data-test-task-card="t-1"]').exists();

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-card="t-1"]').doesNotExist();

    assert.dom('[data-test-task-card="t-2"]').exists();

    assert.dom('[data-test-task-delete-success]').exists();

    assert.dom('[data-test-task-delete-form]').doesNotExist();

    assert.dom('[data-test-task-project-filter]').hasValue('p-1');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    const api = this.owner.lookup('service:api');

    const [tasks, comments, notifications, logs, projects, users] =
      await Promise.all([
        api.findAll('tasks'),
        api.findAll('comments'),
        api.findAll('notifications'),
        api.findAll('activityLogs'),
        api.findAll('projects'),
        api.findAll('users'),
      ]);

    assert.false(tasks.some((task) => task.id === 't-1'));

    assert.false(comments.some((comment) => comment.taskId === 't-1'));

    assert.false(
      notifications.some(
        (item) => item.id === 'delete-n-1' || item.id === 'delete-n-2',
      ),
    );

    assert.false(
      logs.some((item) => item.id === 'delete-a-1' || item.id === 'delete-a-2'),
    );

    // Preserve unrelated records.
    assert.true(tasks.some((task) => task.id === 't-2'));

    assert.true(comments.some((comment) => comment.id === 'delete-c-2'));

    assert.true(notifications.some((item) => item.id === 'delete-n-3'));

    assert.true(logs.some((item) => item.id === 'delete-a-3'));

    assert.true(projects.some((project) => project.id === 'p-1'));

    assert.strictEqual(users.length, 3);
  });
  test('it cancels task deletion without deleting dependencies', async function (assert) {
    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    await click('[data-test-delete-task="t-1"]');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-delete-preview]').exists();

    await click('[data-test-task-delete-cancel]');

    assert.dom('[data-test-task-delete-form]').doesNotExist();

    assert.dom('[data-test-task-card="t-1"]').exists();

    const api = this.owner.lookup('service:api');

    const [tasks, comments, logs, notifications] = await Promise.all([
      api.findAll('tasks'),
      api.findAll('comments'),
      api.findAll('activityLogs'),
      api.findAll('notifications'),
    ]);

    assert.true(tasks.some((task) => task.id === 't-1'));

    assert.true(comments.some((comment) => comment.id === 'delete-c-1'));

    assert.true(logs.some((item) => item.id === 'delete-a-1'));

    assert.true(notifications.some((item) => item.id === 'delete-n-1'));
  });
  test('it stops task deletion when a dependency deletion fails', async function (assert) {
    this.owner.register('service:api', FailingTaskDeletionApi);

    await visit('/tasks');

    await click('[data-test-delete-task="t-1"]');

    await click('[data-test-task-delete-confirm]');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-delete-error]').exists();

    assert.dom('[data-test-task-card="t-1"]').exists();

    assert.dom('[data-test-task-delete-confirm]').isDisabled();

    assert.dom('[data-test-task-delete-success]').doesNotExist();

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    assert.true(tasks.some((task) => task.id === 't-1'));
  });
  test('it requires confirmation again when task dependencies change', async function (assert) {
    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    await click('[data-test-delete-task="t-1"]');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-delete-total]').hasText('6');

    const api = this.owner.lookup('service:api');

    await api.deleteRecord('notifications', 'delete-n-1');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-card="t-1"]').exists();

    assert.dom('[data-test-task-delete-error]').exists();

    assert.dom('[data-test-task-delete-total]').hasText('5');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-card="t-1"]').doesNotExist();

    assert.dom('[data-test-task-delete-success]').exists();
  });
  test('it prevents managers from deleting tasks', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    assert.dom('[data-test-delete-task]').doesNotExist();

    assert.dom('[data-test-edit-task]').exists();

    assert.dom('[data-test-new-task]').exists();
  });
  test('it prevents members from deleting tasks', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    assert.dom('[data-test-delete-task]').doesNotExist();

    assert.dom('[data-test-edit-task]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });
  test('it deletes newly created tasks without refreshing the page', async function (assert) {
    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks');

    await fillTaskForm();

    await click('[data-test-create-task-submit]');

    assert.dom('[data-test-task-card="t-new-1"]').exists();

    await click('[data-test-delete-task="t-new-1"]');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-delete-total]').hasText('1');

    await click('[data-test-task-delete-confirm]');

    assert.dom('[data-test-task-card="t-new-1"]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    assert.false(tasks.some((task) => task.id === 't-new-1'));
  });
  test('it assigns a task without changing other task fields', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    const api = this.owner.lookup('service:api');

    const original = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    await click('[data-test-assign-task="t-1"]');

    assert.dom('[data-test-task-quick-assignee]').hasValue('u-1');

    assert.dom('[data-test-task-assign-submit]').isDisabled();

    await select('[data-test-task-quick-assignee]', 'u-2');

    await click('[data-test-task-assign-submit]');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-assignee]')
      .hasText('Ali Mohammadi');

    assert.dom('[data-test-task-assign-form]').doesNotExist();

    assert.dom('[data-test-task-assign-success]').exists();

    assert.dom('[data-test-task-project-filter]').hasValue('p-1');

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(updated?.assigneeId, 'u-2');

    assert.strictEqual(updated?.title, original?.title);
    assert.strictEqual(updated?.status, original?.status);
    assert.strictEqual(updated?.priority, original?.priority);
    assert.strictEqual(updated?.position, original?.position);
    assert.strictEqual(updated?.reporterId, original?.reporterId);
    assert.strictEqual(updated?.projectId, original?.projectId);

    assert.deepEqual(updated?.tags, original?.tags);
  });
  test('it unassigns a task and updates the my tasks filter', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await select('[data-test-task-assignee-filter]', 'me');

    assert.dom('[data-test-task-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-task-card="t-1"]').exists();

    await click('[data-test-assign-task="t-1"]');

    await select('[data-test-task-quick-assignee]', '');

    await click('[data-test-task-assign-submit]');

    assert.dom('[data-test-task-assignee-filter]').hasValue('me');

    assert.dom('[data-test-task-card="t-1"]').doesNotExist();

    assert.dom('[data-test-tasks-empty]').exists();

    await select('[data-test-task-assignee-filter]', 'unassigned');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-assignee]')
      .hasText('Unassigned');

    const api = this.owner.lookup('service:api');

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(updated?.assigneeId, null);
  });
  test('it only offers eligible project members and cancels assignment changes', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-assign-task="t-4"]');

    assert
      .dom('[data-test-task-quick-assignee] option[value="u-1"]')
      .doesNotExist();

    assert.dom('[data-test-task-quick-assignee] option[value="u-2"]').exists();

    assert.dom('[data-test-task-quick-assignee] option[value="u-3"]').exists();

    assert.dom('[data-test-edit-task="t-4"]').isDisabled();

    assert.dom('[data-test-delete-task="t-4"]').isDisabled();

    await select('[data-test-task-quick-assignee]', 'u-2');

    await click('[data-test-task-assign-cancel]');

    assert.dom('[data-test-task-assign-form]').doesNotExist();

    assert
      .dom('[data-test-task-card="t-4"] [data-test-task-assignee]')
      .hasText('Maryam Rezaei');

    const api = this.owner.lookup('service:api');

    const task = (await api.findAll('tasks')).find((item) => item.id === 't-4');

    assert.strictEqual(task?.assigneeId, 'u-3');
  });
  test('it allows managers to assign tasks', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-assign-task="t-1"]');

    await select('[data-test-task-quick-assignee]', 'u-2');

    await click('[data-test-task-assign-submit]');

    await select('[data-test-task-assignee-filter]', 'me');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-1"]').exists();
    assert.dom('[data-test-task-card="t-2"]').exists();

    assert.dom('[data-test-delete-task]').doesNotExist();
  });
  test('it allows members to filter their own tasks without assignment permissions', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    assert.dom('[data-test-assign-task]').doesNotExist();

    await select('[data-test-task-assignee-filter]', 'me');

    assert.dom('[data-test-task-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-task-card="t-3"]').exists();
    assert.dom('[data-test-task-card="t-4"]').exists();

    await click('[data-test-reset-task-filters]');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });
  test('it handles task assignment errors without losing the selected assignee', async function (assert) {
    this.owner.register('service:api', FailingTaskEditingApi);

    await visit('/tasks');

    await click('[data-test-assign-task="t-1"]');

    await select('[data-test-task-quick-assignee]', 'u-2');

    await click('[data-test-task-assign-submit]');

    assert
      .dom('[data-test-task-assign-error]')
      .hasText('Unable to update the task assignment.');

    assert.dom('[data-test-task-quick-assignee]').hasValue('u-2');

    assert.dom('[data-test-task-assign-form]').exists();

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-assignee]')
      .hasText('Sara Ahmadi');
  });
  test('it prevents assignment changes when the task has been externally updated', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-assign-task="t-1"]');

    const api = this.owner.lookup('service:api');

    await api.updateRecord('tasks', 't-1', {
      title: 'Externally updated task',
      updatedAt: '2030-01-01T10:00:00Z',
    });

    await select('[data-test-task-quick-assignee]', 'u-2');

    await click('[data-test-task-assign-submit]');

    assert
      .dom('[data-test-task-assign-error]')
      .includesText('This task has changed.');

    assert.dom('[data-test-task-assign-form]').exists();

    const current = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(current?.title, 'Externally updated task');

    assert.strictEqual(current?.assigneeId, 'u-1');
  });
  test('it updates task priority without changing position or other fields', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    const api = this.owner.lookup('service:api');

    const original = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    await click('[data-test-task-workflow="t-1"]');

    assert.dom('[data-test-task-workflow-status]').hasValue('completed');

    assert.dom('[data-test-task-workflow-submit]').isDisabled();

    await select('[data-test-task-workflow-priority]', 'urgent');

    await click('[data-test-task-workflow-submit]');

    assert
      .dom('[data-test-task-card="t-1"] [data-test-task-priority]')
      .hasText('Urgent');

    assert.dom('[data-test-task-workflow-success]').exists();

    assert.dom('[data-test-task-workflow-form]').doesNotExist();

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(updated?.priority, 'urgent');
    assert.strictEqual(updated?.status, original?.status);
    assert.strictEqual(updated?.position, original?.position);
    assert.strictEqual(updated?.assigneeId, original?.assigneeId);
    assert.strictEqual(updated?.title, original?.title);
    assert.strictEqual(updated?.reporterId, original?.reporterId);

    assert.deepEqual(updated?.tags, original?.tags);
  });
  test('it marks a task as completed and updates the active status filter', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await select('[data-test-task-project-filter]', 'p-1');

    await select('[data-test-task-status-filter]', 'todo');

    assert.dom('[data-test-task-card="t-3"]').exists();

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    const expectedPosition =
      tasks
        .filter(
          (task) =>
            task.projectId === 'p-1' &&
            task.status === 'completed' &&
            task.id !== 't-3',
        )
        .reduce((max, task) => Math.max(max, task.position), 0) + 1000;

    await click('[data-test-task-workflow="t-3"]');

    await click('[data-test-task-mark-completed]');

    assert.dom('[data-test-task-workflow-status]').hasValue('completed');

    const beforeSave = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.strictEqual(beforeSave?.status, 'todo');

    await click('[data-test-task-workflow-submit]');

    assert.dom('[data-test-task-status-filter]').hasValue('todo');

    assert.dom('[data-test-task-card="t-3"]').doesNotExist();

    assert.dom('[data-test-tasks-empty]').exists();

    await select('[data-test-task-status-filter]', 'completed');

    assert.dom('[data-test-task-card="t-3"]').exists();

    assert
      .dom('[data-test-task-card="t-3"] [data-test-task-status]')
      .hasText('Completed');

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.strictEqual(updated?.status, 'completed');

    assert.strictEqual(updated?.position, expectedPosition);

    assert.strictEqual(updated?.priority, beforeSave?.priority);
  });
  test('it allows managers to reopen completed tasks', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-task-workflow="t-1"]');

    assert.dom('[data-test-task-mark-completed]').isDisabled();

    await select('[data-test-task-workflow-status]', 'in-progress');

    await select('[data-test-task-workflow-priority]', 'medium');

    await click('[data-test-task-workflow-submit]');

    const api = this.owner.lookup('service:api');

    const updated = (await api.findAll('tasks')).find(
      (task) => task.id === 't-1',
    );

    assert.strictEqual(updated?.status, 'in-progress');

    assert.strictEqual(updated?.priority, 'medium');

    assert.dom('[data-test-task-workflow-success]').exists();

    assert.dom('[data-test-delete-task]').doesNotExist();
  });
  test('it cancels workflow updates without changing task data', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    const api = this.owner.lookup('service:api');

    const original = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    await click('[data-test-task-workflow="t-3"]');

    await select('[data-test-task-workflow-status]', 'review');

    await select('[data-test-task-workflow-priority]', 'urgent');

    assert.dom('[data-test-edit-task="t-3"]').isDisabled();

    assert.dom('[data-test-assign-task="t-3"]').isDisabled();

    assert.dom('[data-test-delete-task="t-3"]').isDisabled();

    await click('[data-test-task-workflow-cancel]');

    assert.dom('[data-test-task-workflow-form]').doesNotExist();

    const current = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.deepEqual(current, original);
  });
  test('it prevents members from changing task workflow', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    assert.dom('[data-test-task-workflow]').doesNotExist();

    assert.dom('[data-test-task-workflow-form]').doesNotExist();

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-task-status-filter]').exists();

    assert.dom('[data-test-task-priority-filter]').exists();
  });
  test('it handles workflow update errors without losing selected values', async function (assert) {
    this.owner.register('service:api', FailingTaskEditingApi);

    await visit('/tasks');

    await click('[data-test-task-workflow="t-3"]');

    await select('[data-test-task-workflow-status]', 'review');

    await select('[data-test-task-workflow-priority]', 'urgent');

    await click('[data-test-task-workflow-submit]');

    assert
      .dom('[data-test-task-workflow-error]')
      .hasText('Unable to update the task workflow.');

    assert.dom('[data-test-task-workflow-status]').hasValue('review');

    assert.dom('[data-test-task-workflow-priority]').hasValue('urgent');

    assert.dom('[data-test-task-workflow-form]').exists();

    const api = this.owner.lookup('service:api');

    const current = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.strictEqual(current?.status, 'todo');

    assert.strictEqual(current?.priority, 'medium');
  });
  test('it prevents workflow changes when a task has been externally updated', async function (assert) {
    this.owner.register('service:api', TaskEditingApi);

    await visit('/tasks');

    await click('[data-test-task-workflow="t-3"]');

    const api = this.owner.lookup('service:api');

    await api.updateRecord('tasks', 't-3', {
      title: 'Externally updated task',
      updatedAt: '2030-01-01T10:00:00Z',
    });

    await select('[data-test-task-workflow-status]', 'completed');

    await click('[data-test-task-workflow-submit]');

    assert
      .dom('[data-test-task-workflow-error]')
      .includesText('This task has changed.');

    assert.dom('[data-test-task-workflow-form]').exists();

    const current = (await api.findAll('tasks')).find(
      (task) => task.id === 't-3',
    );

    assert.strictEqual(current?.title, 'Externally updated task');

    assert.strictEqual(current?.status, 'todo');
  });
  test('it opens task details from the task list', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    await click('[data-test-view-task="t-1"]');

    assert.strictEqual(currentURL(), '/tasks/t-1');

    assert
      .dom('[data-test-task-details-title]')
      .hasText('Configure application');

    assert.dom('[data-test-task-details-project]').hasText('TaskFlow Platform');

    assert.dom('[data-test-task-details-assignee]').hasText('Sara Ahmadi');

    assert.dom('[data-test-task-details-reporter]').hasText('Sara Ahmadi');

    assert.dom('[data-test-task-details-status]').hasText('Completed');

    assert.dom('[data-test-task-details-priority]').hasText('High');

    await click('[data-test-task-details-back]');

    assert.strictEqual(currentURL(), '/tasks');

    assert.dom('[data-test-task-card]').exists({
      count: 4,
    });
  });
  test('it only displays comments and activities related to the selected task', async function (assert) {
    this.owner.register('service:api', TaskDeletionApi);

    await visit('/tasks/t-1');

    assert.dom('[data-test-task-details-comment]').exists({ count: 1 });

    assert
      .dom('[data-test-task-details-comment="delete-c-1"]')
      .includesText('Task comment');

    assert.dom('[data-test-task-details-comment="delete-c-2"]').doesNotExist();

    assert.dom('[data-test-task-details-comment-count]').hasText('1');

    assert.dom('[data-test-task-details-activity]').exists({ count: 2 });

    assert.dom('[data-test-task-details-activity="delete-a-1"]').exists();

    assert.dom('[data-test-task-details-activity="delete-a-2"]').exists();

    assert.dom('[data-test-task-details-activity="delete-a-3"]').doesNotExist();

    assert.dom('[data-test-task-details-activity="a-1"]').doesNotExist();
  });
  test('it navigates from task details to its project details', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks/t-1');

    await click('[data-test-task-details-project]');

    assert.strictEqual(currentURL(), '/projects/p-1');

    assert.dom('[data-test-project-details-name]').hasText('TaskFlow Platform');
  });
  test('it handles a missing task', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks/invalid-task');

    assert.dom('[data-test-task-details-error]').hasText('Task not found.');

    assert.dom('[data-test-task-details]').doesNotExist();

    assert.dom('[data-test-task-details-back]').exists();
  });
  test('it handles task details API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/tasks/t-1');

    assert
      .dom('[data-test-task-details-error]')
      .hasText('Unable to load task details.');

    assert.dom('[data-test-task-details]').doesNotExist();
  });
  test('it allows members to view task details in Persian', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    localStorage.setItem(LOCALE_STORAGE_KEY, 'fa-ir');

    this.owner.register('service:api', MockApiService);

    await visit('/tasks');

    assert.dom('[data-test-view-task="t-3"]').exists();

    await click('[data-test-view-task="t-3"]');

    assert.strictEqual(currentURL(), '/tasks/t-3');

    assert.dom('[data-test-task-details]').exists();

    assert.dom('[data-test-task-details-back]').hasText('بازگشت به وظایف');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });
  test('it redirects guests from task details to login', async function (assert) {
    localStorage.removeItem(SESSION_STORAGE_KEY);

    this.owner.register('service:api', MockApiService);

    await visit('/tasks/t-1');

    assert.strictEqual(currentURL(), '/login');

    assert.dom('[data-test-task-details]').doesNotExist();
  });
  test('it displays an empty state when a task has no comments', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/tasks/t-3');

    assert.dom('[data-test-task-comments-empty]').hasText('No comments yet.');

    assert.dom('[data-test-task-details-comment-count]').hasText('0');

    assert.dom('[data-test-task-details-comment]').doesNotExist();

    assert.dom('[data-test-task-details-activity]').doesNotExist();
  });
});
