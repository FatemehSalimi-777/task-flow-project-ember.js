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
});
