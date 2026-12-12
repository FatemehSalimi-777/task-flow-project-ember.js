import { module, test } from 'qunit';
import {
  visit,
  click,
  currentURL,
  fillIn,
  select,
  find,
  findAll,
  settled,
  waitUntil,
  focus,
} from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';
import { THEME_STORAGE_KEY } from 'taskflow/types/theme';

import type {
  EntityMap,
  ResourceName,
  Task,
  UpdatePayload,
} from 'taskflow/types/entities';

class ArchivedKanbanApi extends MockApiService {
  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const replacements: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      projects: [
        {
          id: 'p-1',
          name: 'TaskFlow Platform',
          description: 'Archived project',
          status: 'archived',
          priority: 'high',
          color: '#6366f1',
          ownerId: 'u-1',
          teamId: 'team-1',
          memberIds: ['u-1', 'u-2', 'u-3'],
          startDate: null,
          dueDate: null,
          createdAt: '2026-12-01T09:00:00Z',
          updatedAt: '2026-12-01T09:00:00Z',
        },
      ],
    };

    const result: EntityMap[K][] = replacements[resource] ?? records;

    return result;
  }
}
async function dispatchDragEvent(
  selector: string,
  eventType: string,
  dataTransfer: DataTransfer,
): Promise<void> {
  const target = find(selector);

  if (!target) {
    throw new Error(`Drag target not found: ${selector}`);
  }

  target.dispatchEvent(
    new DragEvent(eventType, {
      bubbles: true,
      cancelable: true,
      dataTransfer,
    }),
  );

  await settled();
}

async function dispatchRelativeCardEvent(
  taskId: string,
  eventType: 'dragover' | 'drop',
  placement: 'before' | 'after',
  dataTransfer: DataTransfer,
): Promise<void> {
  const target = find(`[data-test-kanban-card-drop-zone="${taskId}"]`);

  if (!target) {
    throw new Error(`Card drop zone not found: ${taskId}`);
  }

  const bounds = target.getBoundingClientRect();

  const clientY =
    bounds.top + bounds.height * (placement === 'before' ? 0.25 : 0.75);

  target.dispatchEvent(
    new DragEvent(eventType, {
      bubbles: true,
      cancelable: true,
      dataTransfer,
      clientY,
    }),
  );

  await settled();
}

module('Acceptance | kanban', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    this.owner.register('service:api', KanbanPersistenceApi);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  class KanbanPersistenceApi extends MockApiService {
    private updatedTasks = new Map<string, Task>();

    patchCount = 0;

    override async findAll<K extends ResourceName>(
      resource: K,
    ): Promise<EntityMap[K][]> {
      const records = await super.findAll(resource);

      const replacements: Partial<{
        [P in ResourceName]: EntityMap[P][];
      }> = {
        tasks: [...this.updatedTasks.values()],
      };

      const updatedRecords: EntityMap[K][] = replacements[resource] ?? [];

      const updatedById = new Map(
        updatedRecords.map((record) => [record.id, record]),
      );

      return records.map((record) => updatedById.get(record.id) ?? record);
    }

    private async getStoredTask(id: string): Promise<Task> {
      const originalTasks = await super.findAll('tasks');

      const task =
        this.updatedTasks.get(id) ??
        originalTasks.find((item) => item.id === id);

      if (!task) {
        throw new Error('Task not found');
      }

      return task;
    }

    async updateRecord(
      resource: ResourceName,
      id: string,
      payload: UpdatePayload<'tasks'>,
    ): Promise<Task> {
      if (resource !== 'tasks') {
        throw new Error('Unsupported resource');
      }

      const current = await this.getStoredTask(id);

      const updated: Task = {
        ...current,
        ...payload,
      };

      this.patchCount += 1;

      this.updatedTasks.set(id, updated);

      return updated;
    }

    async simulateExternalChange(id: string): Promise<void> {
      const current = await this.getStoredTask(id);

      const updated: Task = {
        ...current,

        priority: 'urgent',

        updatedAt: new Date(
          new Date(current.updatedAt).getTime() + 1000,
        ).toISOString(),
      };

      this.updatedTasks.set(id, updated);
    }
  }

  class FailingSecondKanbanMoveApi extends KanbanPersistenceApi {
    override async updateRecord(
      resource: ResourceName,
      id: string,
      payload: UpdatePayload<'tasks'>,
    ): Promise<Task> {
      if (this.patchCount > 0) {
        throw new Error('Second task movement failed');
      }

      return super.updateRecord(resource, id, payload);
    }
  }

  class FailingKanbanPersistenceApi extends KanbanPersistenceApi {
    override updateRecord(): Promise<Task> {
      return Promise.reject(new Error('Task update failed'));
    }
  }
  class DeferredKanbanPersistenceApi extends KanbanPersistenceApi {
    updateStarted = false;

    private shouldFail = false;

    private releaseUpdate: (() => void) | null = null;

    private readonly updateGate = new Promise<void>((resolve) => {
      this.releaseUpdate = resolve;
    });

    completeUpdate(shouldFail = false): void {
      this.shouldFail = shouldFail;
      this.releaseUpdate?.();
    }

    override async updateRecord(
      resource: ResourceName,
      id: string,
      payload: UpdatePayload<'tasks'>,
    ): Promise<Task> {
      this.updateStarted = true;

      await this.updateGate;

      if (this.shouldFail) {
        throw new Error('Deferred task update failed');
      }

      return super.updateRecord(resource, id, payload);
    }
  }
  function dispatchPendingDrop(
    selector: string,
    dataTransfer: DataTransfer,
  ): void {
    const target = find(selector);

    if (!target) {
      throw new Error(`Drop target not found: ${selector}`);
    }

    target.dispatchEvent(
      new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
      }),
    );
  }

  test('it displays tasks in their corresponding workflow columns', async function (assert) {
    await visit('/kanban');

    assert.strictEqual(currentURL(), '/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-2"]',
      )
      .exists();

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-card="t-4"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-1"]',
      )
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-column-count]',
      )
      .hasText('1');
  });

  test('it navigates from a Kanban card to task details', async function (assert) {
    await visit('/kanban');

    await click('[data-test-kanban-card="t-1"] [data-test-kanban-card-title]');

    assert.strictEqual(currentURL(), '/tasks/t-1');

    assert.dom('[data-test-task-details]').exists();
  });

  test('it displays empty workflow columns when no tasks exist', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-error]').doesNotExist();
  });

  test('it handles Kanban API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/kanban');

    assert.dom('[data-test-kanban-error]').exists();

    assert.dom('[data-test-kanban-board]').doesNotExist();
  });

  test('it allows members to view the Kanban board', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    assert.strictEqual(currentURL(), '/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });
  });
  test('it filters Kanban cards by search query', async function (assert) {
    await visit('/kanban');

    await fillIn('[data-test-kanban-search]', '  AUTHENTICATION  ');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-2"]',
      )
      .exists();

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 3,
    });
  });
  test('it filters Kanban cards by project', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-project-filter]', 'p-2');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-card="t-4"]')
      .exists();

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-column-count]')
      .hasText('1');

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-column-count]')
      .hasText('0');

    assert.dom('[data-test-kanban-card="t-1"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-2"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-3"]').doesNotExist();
  });
  test('it filters Kanban cards by priority', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-priority-filter]', 'high');

    assert.dom('[data-test-kanban-card="t-1"]').exists();

    assert.dom('[data-test-kanban-card="t-3"]').doesNotExist();

    assert.dom('[data-test-kanban-priority-filter]').hasValue('high');

    assert.dom('[data-test-kanban-column]').exists({
      count: 4,
    });
  });
  test('it filters assigned and unassigned Kanban tasks', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-assignee-filter]', 'user:u-3');

    assert.dom('[data-test-kanban-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();
    assert.dom('[data-test-kanban-card="t-4"]').exists();

    await select('[data-test-kanban-assignee-filter]', 'unassigned');

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });
  });
  test('it filters Kanban tasks assigned to the current user', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    await select('[data-test-kanban-assignee-filter]', 'me');

    assert.dom('[data-test-kanban-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();
    assert.dom('[data-test-kanban-card="t-4"]').exists();

    assert.dom('[data-test-kanban-card="t-1"]').doesNotExist();
    assert.dom('[data-test-kanban-card="t-2"]').doesNotExist();
  });
  test('it combines Kanban filters and restores the board when filters are reset', async function (assert) {
    await visit('/kanban');

    assert.dom('[data-test-reset-kanban-filters]').doesNotExist();

    await select('[data-test-kanban-project-filter]', 'p-1');

    await select('[data-test-kanban-assignee-filter]', 'user:u-3');

    await fillIn('[data-test-kanban-search]', 'Kanban');

    assert.dom('[data-test-kanban-card]').exists({
      count: 1,
    });

    assert.dom('[data-test-kanban-card="t-3"]').exists();

    await fillIn('[data-test-kanban-search]', 'unmatched-search-value');

    assert.dom('[data-test-kanban-card]').doesNotExist();

    assert.dom('[data-test-kanban-column-empty]').exists({
      count: 4,
    });

    await click('[data-test-reset-kanban-filters]');

    assert.dom('[data-test-kanban-search]').hasValue('');

    assert.dom('[data-test-kanban-project-filter]').hasValue('');

    assert.dom('[data-test-kanban-assignee-filter]').hasValue('');

    assert.dom('[data-test-kanban-priority-filter]').hasValue('');

    assert.dom('[data-test-kanban-card]').exists({
      count: 4,
    });

    assert.dom('[data-test-reset-kanban-filters]').doesNotExist();
  });
  test('it persists task movements through the API', async function (assert) {
    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    const originalTasks = await api.findAll('tasks');

    const original = originalTasks.find((task) => task.id === 't-3');

    const destinationTask = originalTasks.find((task) => task.id === 't-2');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'dragover',
      transfer,
    );

    assert
      .dom('[data-test-kanban-column="in-progress"]')
      .hasAttribute('data-test-kanban-drop-target', 'true');

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'drop',
      transfer,
    );

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .doesNotExist();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-column-count]')
      .hasText('0');

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-column-count]',
      )
      .hasText('2');

    assert.dom('[data-test-kanban-move-success]').exists();

    assert.dom('[data-test-kanban-move-loading]').doesNotExist();

    const savedTasks = await api.findAll('tasks');

    const saved = savedTasks.find((task) => task.id === 't-3');

    assert.strictEqual(saved?.status, 'in-progress');

    assert.strictEqual(
      saved?.position,
      (destinationTask?.position ?? 0) + 1000,
    );

    assert.notStrictEqual(saved?.updatedAt, original?.updatedAt);

    assert.strictEqual(saved?.title, original?.title);

    assert.strictEqual(saved?.description, original?.description);

    assert.strictEqual(saved?.priority, original?.priority);

    assert.strictEqual(saved?.assigneeId, original?.assigneeId);

    assert.strictEqual(saved?.projectId, original?.projectId);

    assert.strictEqual(saved?.reporterId, original?.reporterId);

    assert.strictEqual(saved?.createdAt, original?.createdAt);

    // Verify that the saved status survives route re-entry.
    await visit('/tasks');
    await visit('/kanban');

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .doesNotExist();
  });
  test('it clears drag state when dragging is cancelled', async function (assert) {
    await visit('/kanban');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="review"]',
      'dragover',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragend',
      transfer,
    );

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('data-test-kanban-dragging', 'false');

    assert
      .dom('[data-test-kanban-column="review"]')
      .hasAttribute('data-test-kanban-drop-target', 'false');

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();
  });
  test('it ignores dropping a task into its current column', async function (assert) {
    await visit('/kanban');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="todo"]',
      'dragover',
      transfer,
    );

    assert
      .dom('[data-test-kanban-column="todo"]')
      .hasAttribute('data-test-kanban-drop-target', 'false');

    await dispatchDragEvent(
      '[data-test-kanban-column="todo"]',
      'drop',
      transfer,
    );

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();
  });
  test('it prevents members from dragging Kanban cards', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    assert.dom('[data-test-kanban-card][draggable="true"]').doesNotExist();

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'drop',
      transfer,
    );

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();
  });
  test('it prevents dragging tasks from archived or missing projects', async function (assert) {
    this.owner.register('service:api', ArchivedKanbanApi);

    await visit('/kanban');

    assert.dom('[data-test-kanban-card]').exists({ count: 4 });

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('draggable', 'false');

    assert
      .dom('[data-test-kanban-card="t-4"]')
      .hasAttribute('draggable', 'false');

    assert.dom('[data-test-kanban-card][draggable="true"]').doesNotExist();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();
  });
  test('it calculates task position using hidden tasks in the destination column', async function (assert) {
    await visit('/kanban');

    await fillIn('[data-test-kanban-search]', 'Configure application');

    assert.dom('[data-test-kanban-card]').exists({ count: 1 });

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-1"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'dragover',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'drop',
      transfer,
    );

    assert.dom('[data-test-kanban-search]').hasValue('Configure application');

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-1"]',
      )
      .exists();

    await click('[data-test-reset-kanban-filters]');

    const cardIds = findAll(
      '[data-test-kanban-column="in-progress"] [data-test-kanban-card]',
    ).map((element) => element.getAttribute('data-test-kanban-card'));

    assert.deepEqual(cardIds, ['t-2', 't-1']);
  });
  test('it rejects a drag payload that does not match the active task', async function (assert) {
    await visit('/kanban');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    transfer.setData('text/plain', 't-1');

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'drop',
      transfer,
    );

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('data-test-kanban-dragging', 'false');
  });
  test('it keeps the original card position when the API update fails', async function (assert) {
    this.owner.register('service:api', FailingKanbanPersistenceApi);

    await visit('/kanban');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'dragover',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'drop',
      transfer,
    );

    assert.dom('[data-test-kanban-move-error]').exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert.dom('[data-test-kanban-move-loading]').doesNotExist();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .doesNotExist();

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('draggable', 'true');

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    const task = tasks.find((item) => item.id === 't-3');

    assert.strictEqual(task?.status, 'todo');
  });
  test('it rejects task movements when the saved task has changed', async function (assert) {
    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    await api.simulateExternalChange('t-3');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'dragover',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'drop',
      transfer,
    );

    assert.dom('[data-test-kanban-move-error]').exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.strictEqual(
      api.patchCount,
      0,
      'No PATCH should be sent for stale task data',
    );

    const tasks = await api.findAll('tasks');

    const task = tasks.find((item) => item.id === 't-3');

    assert.strictEqual(task?.status, 'todo');
    assert.strictEqual(task?.priority, 'urgent');
  });
  test('it supports multiple persisted movements of the same task', async function (assert) {
    await visit('/kanban');

    const firstTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      firstTransfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'drop',
      firstTransfer,
    );

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    const secondTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      secondTransfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'drop',
      secondTransfer,
    );

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert.dom('[data-test-kanban-move-error]').doesNotExist();

    assert.dom('[data-test-kanban-move-success]').exists();

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    assert.strictEqual(api.patchCount, 2);

    const tasks = await api.findAll('tasks');

    const movedTask = tasks.find((item) => item.id === 't-3');

    const existingTask = tasks.find((item) => item.id === 't-1');

    assert.strictEqual(movedTask?.status, 'completed');

    assert.strictEqual(
      movedTask?.position,
      (existingTask?.position ?? 0) + 1000,
    );
  });
  test('it moves the card optimistically before the API responds', async function (assert) {
    this.owner.register('service:api', DeferredKanbanPersistenceApi);

    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof DeferredKanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'dragover',
      transfer,
    );

    try {
      dispatchPendingDrop('[data-test-kanban-column="in-progress"]', transfer);

      await waitUntil(() => api.updateStarted);

      // The card must move before the PATCH resolves.
      assert
        .dom(
          '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
        )
        .exists();

      assert
        .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
        .doesNotExist();

      assert
        .dom(
          '[data-test-kanban-column="in-progress"] [data-test-kanban-column-count]',
        )
        .hasText('2');

      assert.dom('[data-test-kanban-move-loading]').exists();

      assert.dom('[data-test-kanban-move-success]').doesNotExist();

      assert.dom('[data-test-kanban-card][draggable="true"]').doesNotExist();

      const tasks = await api.findAll('tasks');

      const pendingTask = tasks.find((task) => task.id === 't-3');

      // The server still contains the original status.
      assert.strictEqual(pendingTask?.status, 'todo');

      assert.strictEqual(api.patchCount, 0);
    } finally {
      api.completeUpdate();

      await waitUntil(() => !find('[data-test-kanban-move-loading]'));

      await settled();
    }

    assert.dom('[data-test-kanban-move-success]').exists();

    assert.dom('[data-test-kanban-move-loading]').doesNotExist();

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('draggable', 'true');

    const savedTasks = await api.findAll('tasks');

    const savedTask = savedTasks.find((task) => task.id === 't-3');

    assert.strictEqual(savedTask?.status, 'in-progress');

    assert.strictEqual(api.patchCount, 1);

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();
  });
  test('it rolls back an optimistic movement when the API fails', async function (assert) {
    this.owner.register('service:api', DeferredKanbanPersistenceApi);

    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof DeferredKanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const originalTasks = await api.findAll('tasks');

    const original = originalTasks.find((task) => task.id === 't-3');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="completed"]',
      'dragover',
      transfer,
    );

    try {
      dispatchPendingDrop('[data-test-kanban-column="completed"]', transfer);

      await waitUntil(() => api.updateStarted);

      // The optimistic card is already in the destination.
      assert
        .dom(
          '[data-test-kanban-column="completed"] [data-test-kanban-card="t-3"]',
        )
        .exists();

      assert
        .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
        .doesNotExist();

      assert.dom('[data-test-kanban-move-loading]').exists();

      assert
        .dom(
          '[data-test-kanban-column="completed"] [data-test-kanban-column-count]',
        )
        .hasText('2');
    } finally {
      // Reject the pending PATCH.
      api.completeUpdate(true);

      await waitUntil(() => !find('[data-test-kanban-move-loading]'));

      await settled();
    }

    assert.dom('[data-test-kanban-move-error]').exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert.dom('[data-test-kanban-move-loading]').doesNotExist();

    // The card must return to the original column.
    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-3"]',
      )
      .doesNotExist();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-column-count]')
      .hasText('1');

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-column-count]',
      )
      .hasText('1');

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('draggable', 'true');

    const tasks = await api.findAll('tasks');

    const restoredTask = tasks.find((task) => task.id === 't-3');

    assert.deepEqual(restoredTask, original);

    assert.strictEqual(api.patchCount, 0);
  });
  test('it persists movements before and after another card', async function (assert) {
    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const firstTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      firstTransfer,
    );

    await dispatchRelativeCardEvent('t-2', 'dragover', 'before', firstTransfer);

    assert.dom('[data-test-kanban-drop-before="t-2"]').exists();

    await dispatchRelativeCardEvent('t-2', 'drop', 'before', firstTransfer);

    const columnSelector =
      '[data-test-kanban-column="in-progress"] [data-test-kanban-card]';

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-3', 't-2'],
    );

    const secondTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      secondTransfer,
    );

    await dispatchRelativeCardEvent('t-2', 'dragover', 'after', secondTransfer);

    assert.dom('[data-test-kanban-drop-after="t-2"]').exists();

    await dispatchRelativeCardEvent('t-2', 'drop', 'after', secondTransfer);

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-2', 't-3'],
    );

    assert.strictEqual(api.patchCount, 2);

    const tasks = await api.findAll('tasks');

    const moved = tasks.find((task) => task.id === 't-3');
    const anchor = tasks.find((task) => task.id === 't-2');

    assert.strictEqual(moved?.status, 'in-progress');

    assert.strictEqual(moved?.position, (anchor?.position ?? 0) + 1000);

    await visit('/tasks');
    await visit('/kanban');

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-2', 't-3'],
    );
  });
  test('it rejects relative movements against cards from another project', async function (assert) {
    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchRelativeCardEvent('t-4', 'dragover', 'before', transfer);

    assert.dom('[data-test-kanban-drop-before="t-4"]').doesNotExist();

    await dispatchRelativeCardEvent('t-4', 'drop', 'before', transfer);

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.strictEqual(api.patchCount, 0);

    assert.dom('[data-test-kanban-move-success]').doesNotExist();
  });
  test('it restores the last saved order when reordering fails', async function (assert) {
    this.owner.register('service:api', FailingSecondKanbanMoveApi);

    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof FailingSecondKanbanMoveApi)) {
      throw new Error('Unexpected API service');
    }

    const firstTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      firstTransfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="in-progress"]',
      'drop',
      firstTransfer,
    );

    assert.dom('[data-test-kanban-move-success]').exists();

    const savedTasks = await api.findAll('tasks');

    const savedTask = savedTasks.find((task) => task.id === 't-3');

    const secondTransfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      secondTransfer,
    );

    await dispatchRelativeCardEvent(
      't-2',
      'dragover',
      'before',
      secondTransfer,
    );

    await dispatchRelativeCardEvent('t-2', 'drop', 'before', secondTransfer);

    assert.dom('[data-test-kanban-move-error]').exists();

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert.deepEqual(
      findAll(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card]',
      ).map((element) => element.getAttribute('data-test-kanban-card')),
      ['t-2', 't-3'],
    );

    const tasks = await api.findAll('tasks');

    const restoredTask = tasks.find((task) => task.id === 't-3');

    assert.deepEqual(restoredTask, savedTask);

    assert.strictEqual(api.patchCount, 1);
  });
  test('it moves a task without dragging and preserves focus', async function (assert) {
    await visit('/kanban');

    assert.dom('[data-test-kanban-move-controls]').exists();

    await select('[data-test-kanban-move-task]', 't-3');

    await select('[data-test-kanban-move-status]', 'in-progress');

    assert
      .dom('[data-test-kanban-move-to-status]')
      .hasAttribute('aria-disabled', 'false');

    await focus('[data-test-kanban-move-to-status]');

    await click('[data-test-kanban-move-to-status]');

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert.dom('[data-test-kanban-move-success]').exists();

    assert.dom('[data-test-kanban-live-status]').hasText(/\S/);

    assert
      .dom('[data-test-kanban-move-to-status]')
      .hasAttribute('aria-disabled', 'true');

    assert.strictEqual(
      document.activeElement,
      find('[data-test-kanban-move-to-status]'),
      'Focus remains on the movement button',
    );

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    const task = tasks.find((item) => item.id === 't-3');

    assert.strictEqual(task?.status, 'in-progress');
  });
  test('it reorders tasks using earlier and later controls', async function (assert) {
    await visit('/kanban');

    await select('[data-test-kanban-move-task]', 't-3');

    await select('[data-test-kanban-move-status]', 'in-progress');

    await click('[data-test-kanban-move-to-status]');

    const columnSelector =
      '[data-test-kanban-column="in-progress"] [data-test-kanban-card]';

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-2', 't-3'],
    );

    assert
      .dom('[data-test-kanban-move-earlier]')
      .hasAttribute('aria-disabled', 'false');

    assert
      .dom('[data-test-kanban-move-later]')
      .hasAttribute('aria-disabled', 'true');

    await click('[data-test-kanban-move-earlier]');

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-3', 't-2'],
    );

    assert
      .dom('[data-test-kanban-move-earlier]')
      .hasAttribute('aria-disabled', 'true');

    assert
      .dom('[data-test-kanban-move-later]')
      .hasAttribute('aria-disabled', 'false');

    await click('[data-test-kanban-move-later]');

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-2', 't-3'],
    );

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    assert.strictEqual(api.patchCount, 3);

    await visit('/tasks');
    await visit('/kanban');

    assert.deepEqual(
      findAll(columnSelector).map((element) =>
        element.getAttribute('data-test-kanban-card'),
      ),
      ['t-2', 't-3'],
    );
  });
  test('it rolls back accessible movements when the API fails', async function (assert) {
    this.owner.register('service:api', FailingKanbanPersistenceApi);

    await visit('/kanban');

    await select('[data-test-kanban-move-task]', 't-3');

    await select('[data-test-kanban-move-status]', 'completed');

    await click('[data-test-kanban-move-to-status]');

    assert.dom('[data-test-kanban-move-error]').exists();

    assert.dom('[data-test-kanban-live-error]').hasText(/\S/);

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-card="t-3"]')
      .exists();

    assert.dom('[data-test-kanban-move-task]').hasValue('t-3');

    assert
      .dom('[data-test-kanban-move-to-status]')
      .hasAttribute('aria-disabled', 'false');

    const api = this.owner.lookup('service:api');

    const tasks = await api.findAll('tasks');

    const task = tasks.find((item) => item.id === 't-3');

    assert.strictEqual(task?.status, 'todo');
  });
  test('it hides movement controls for members', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/kanban');

    assert.dom('[data-test-kanban-board]').exists();

    assert.dom('[data-test-kanban-card]').exists({ count: 4 });

    assert.dom('[data-test-kanban-move-controls]').doesNotExist();

    assert.dom('[data-test-kanban-card][draggable="true"]').doesNotExist();
  });
  test('it excludes unavailable project tasks from movement controls', async function (assert) {
    this.owner.register('service:api', ArchivedKanbanApi);

    await visit('/kanban');

    assert.dom('[data-test-kanban-move-controls]').exists();

    assert.dom('[data-test-kanban-card]').exists({ count: 4 });

    assert.dom('[data-test-kanban-move-task]').isDisabled();

    assert.dom('[data-test-kanban-move-status]').isDisabled();

    assert
      .dom('[data-test-kanban-move-task] option[value="t-3"]')
      .doesNotExist();

    assert
      .dom('[data-test-kanban-move-task] option[value="t-4"]')
      .doesNotExist();

    assert
      .dom('[data-test-kanban-move-to-status]')
      .hasAttribute('aria-disabled', 'true');

    assert
      .dom('[data-test-kanban-move-earlier]')
      .hasAttribute('aria-disabled', 'true');

    assert
      .dom('[data-test-kanban-move-later]')
      .hasAttribute('aria-disabled', 'true');
  });
  test('it renders the responsive board with semantic status colors', async function (assert) {
    await visit('/kanban');

    assert
      .dom('[data-test-kanban-scroll-region]')
      .exists()
      .hasAttribute('role', 'region')
      .hasAttribute('tabindex', '0')
      .hasClass('overflow-x-auto');

    assert
      .dom('[data-test-kanban-board]')
      .hasClass('grid-cols-1')
      .hasClass('sm:grid-cols-4');

    assert
      .dom('[data-test-kanban-column="todo"] [data-test-kanban-column-title]')
      .hasClass('bg-surface-hover')
      .hasClass('text-muted');

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-column-title]',
      )
      .hasClass('bg-info-soft')
      .hasClass('text-info');

    assert
      .dom('[data-test-kanban-column="review"] [data-test-kanban-column-title]')
      .hasClass('bg-warning-soft')
      .hasClass('text-warning');

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-column-title]',
      )
      .hasClass('bg-success-soft')
      .hasClass('text-success');

    assert
      .dom('[data-test-kanban-card="t-1"] [data-test-kanban-card-priority]')
      .hasClass('bg-warning-soft')
      .hasClass('text-warning');
  });
  test('it supports Persian localization and RTL layout', async function (assert) {
    const previousLocale = localStorage.getItem(LOCALE_STORAGE_KEY);

    const previousLang = document.documentElement.lang;
    const previousDirection = document.documentElement.dir;

    try {
      await visit('/kanban');

      await select('[data-test-language-select]', 'fa-ir');

      assert.strictEqual(document.documentElement.dir, 'rtl');

      assert.strictEqual(document.documentElement.lang, 'fa-ir');

      assert.dom('[data-test-page-title]').hasText('Ø¨Ø±Ø¯ Ú©Ø§Ù†Ø¨Ø§Ù†');

      assert
        .dom('[data-test-kanban-scroll-region]')
        .hasAttribute('aria-label', 'Ø¨Ø±Ø¯ Ú©Ø§Ù†Ø¨Ø§Ù† Ú¯Ø±Ø¯Ø´ Ú©Ø§Ø±');

      assert.dom('[data-test-kanban-column]').exists({ count: 4 });

      assert.dom('[data-test-kanban-card]').exists({ count: 4 });

      assert
        .dom('#kanban-move-controls-title')
        .hasText('Ø¬Ø§Ø¨Ù‡â€ŒØ¬Ø§ÛŒÛŒ ÙˆØ¸ÛŒÙÙ‡');

      await select('[data-test-language-select]', 'en-us');

      assert.strictEqual(document.documentElement.dir, 'ltr');

      assert
        .dom('[data-test-kanban-scroll-region]')
        .hasAttribute('aria-label', 'Kanban workflow board');
    } finally {
      if (previousLocale === null) {
        localStorage.removeItem(LOCALE_STORAGE_KEY);
      } else {
        localStorage.setItem(LOCALE_STORAGE_KEY, previousLocale);
      }

      document.documentElement.lang = previousLang;
      document.documentElement.dir = previousDirection;
    }
  });
  test('it preserves Kanban cards and semantic colors when switching themes', async function (assert) {
    const previousPreference = localStorage.getItem(THEME_STORAGE_KEY);

    const previousTheme = document.documentElement.dataset.theme;

    try {
      await visit('/kanban');

      await select('[data-test-theme-select]', 'dark');

      assert.strictEqual(document.documentElement.dataset.theme, 'dark');

      assert
        .dom('[data-test-kanban-card="t-3"]')
        .hasClass('bg-surface')
        .hasClass('border-border');

      assert
        .dom(
          '[data-test-kanban-column="completed"] [data-test-kanban-column-title]',
        )
        .hasClass('bg-success-soft')
        .hasClass('text-success');

      assert.dom('[data-test-kanban-card]').exists({ count: 4 });

      assert.dom('[data-test-kanban-move-controls]').exists();

      await select('[data-test-theme-select]', 'light');

      assert.strictEqual(document.documentElement.dataset.theme, 'light');

      assert.dom('[data-test-kanban-card]').exists({ count: 4 });
    } finally {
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
    }
  });
  test('it allows managers to persist Kanban movements', async function (assert) {
    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const users = await api.findAll('users');

    const manager = users.find((user) => user.role === 'manager');

    if (!manager) {
      throw new Error('Manager fixture not found');
    }

    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: manager.id,
        name: manager.name,
        email: manager.email,
        role: manager.role,
      }),
    );

    await visit('/kanban');

    assert.dom('[data-test-kanban-move-controls]').exists();

    assert
      .dom('[data-test-kanban-card="t-3"]')
      .hasAttribute('draggable', 'true');

    await select('[data-test-kanban-move-task]', 't-3');

    await select('[data-test-kanban-move-status]', 'completed');

    await click('[data-test-kanban-move-to-status]');

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert.dom('[data-test-kanban-move-success]').exists();

    assert.strictEqual(api.patchCount, 1);

    const tasks = await api.findAll('tasks');

    const task = tasks.find((item) => item.id === 't-3');

    assert.strictEqual(task?.status, 'completed');

    await visit('/tasks');
    await visit('/kanban');

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-3"]',
      )
      .exists();
  });
  test('it does not send API updates for unchanged task movements', async function (assert) {
    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof KanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    const originalTasks = await api.findAll('tasks');

    await select('[data-test-kanban-move-task]', 't-3');

    assert
      .dom('[data-test-kanban-move-to-status]')
      .hasAttribute('aria-disabled', 'true');

    assert
      .dom('[data-test-kanban-move-earlier]')
      .hasAttribute('aria-disabled', 'true');

    assert
      .dom('[data-test-kanban-move-later]')
      .hasAttribute('aria-disabled', 'true');

    await click('[data-test-kanban-move-to-status]');
    await click('[data-test-kanban-move-earlier]');
    await click('[data-test-kanban-move-later]');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    await dispatchDragEvent(
      '[data-test-kanban-column="todo"]',
      'drop',
      transfer,
    );

    assert.strictEqual(
      api.patchCount,
      0,
      'No PATCH is required when the order is unchanged',
    );

    assert.deepEqual(await api.findAll('tasks'), originalTasks);

    assert.dom('[data-test-kanban-move-success]').doesNotExist();

    assert.dom('[data-test-kanban-move-error]').doesNotExist();
  });
  test('it prevents additional movements while an API update is pending', async function (assert) {
    this.owner.register('service:api', DeferredKanbanPersistenceApi);

    await visit('/kanban');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof DeferredKanbanPersistenceApi)) {
      throw new Error('Unexpected API service');
    }

    await select('[data-test-kanban-move-task]', 't-1');

    await select('[data-test-kanban-move-status]', 'review');

    const transfer = new DataTransfer();

    await dispatchDragEvent(
      '[data-test-kanban-card="t-3"]',
      'dragstart',
      transfer,
    );

    try {
      dispatchPendingDrop('[data-test-kanban-column="in-progress"]', transfer);

      await waitUntil(
        () =>
          api.updateStarted && Boolean(find('[data-test-kanban-move-loading]')),
      );

      assert.dom('[data-test-kanban-card][draggable="true"]').doesNotExist();

      assert.dom('[data-test-kanban-move-task]').isDisabled();

      assert.dom('[data-test-kanban-move-status]').isDisabled();

      assert
        .dom('[data-test-kanban-move-to-status]')
        .hasAttribute('aria-disabled', 'true');

      const button = find('[data-test-kanban-move-to-status]');

      if (!button) {
        throw new Error('Movement button not found');
      }

      // Attempt another movement while saving.
      button.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
        }),
      );

      assert.strictEqual(api.patchCount, 0);
    } finally {
      api.completeUpdate();

      await waitUntil(() => !find('[data-test-kanban-move-loading]'));

      await settled();
    }

    assert.strictEqual(
      api.patchCount,
      1,
      'Only the first movement should be persisted',
    );

    assert
      .dom(
        '[data-test-kanban-column="in-progress"] [data-test-kanban-card="t-3"]',
      )
      .exists();

    assert
      .dom(
        '[data-test-kanban-column="completed"] [data-test-kanban-card="t-1"]',
      )
      .exists();

    const tasks = await api.findAll('tasks');

    assert.strictEqual(
      tasks.find((task) => task.id === 't-1')?.status,
      'completed',
    );

    assert.strictEqual(
      tasks.find((task) => task.id === 't-3')?.status,
      'in-progress',
    );
  });
});
