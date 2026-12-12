import { module, test } from 'qunit';

import type { TaskStatus } from 'taskflow/types/entities';

import type { TaskListItem } from 'taskflow/types/tasks';

import { buildKanbanColumns } from 'taskflow/utils/kanban-columns';

function createItem(
  id: string,
  status: TaskStatus,
  position: number,
  projectId = 'p-1',
): TaskListItem {
  return {
    task: {
      id,
      projectId,
      title: `Task ${id}`,
      description: '',
      status,
      priority: 'medium',
      assigneeId: null,
      reporterId: 'u-1',
      tags: [],
      position,
      estimatedHours: 0,
      dueDate: null,
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },

    projectName: 'Test Project',
    assigneeName: null,
    dueDate: null,
    statusKey: `dashboard.status.${status}`,
    priorityKey: 'projects.priority.medium',
  };
}

module('Unit | Utility | kanban-columns', function () {
  test('it creates all workflow columns even without tasks', function (assert) {
    const columns = buildKanbanColumns([]);

    assert.deepEqual(
      columns.map((column) => column.status),
      ['todo', 'in-progress', 'review', 'completed'],
    );

    assert.true(columns.every((column) => column.tasks.length === 0));
  });

  test('it groups and sorts tasks without mutating the original array', function (assert) {
    const items: TaskListItem[] = [
      createItem('t-3', 'todo', 3000),
      createItem('t-5', 'todo', 1000, 'p-2'),
      createItem('t-2', 'todo', 2000),
      createItem('t-1', 'todo', 1000),
      createItem('t-4', 'completed', 1000),
    ];

    const originalIds = items.map((item) => item.task.id);

    const columns = buildKanbanColumns(items);

    const todo = columns.find((column) => column.status === 'todo');

    const completed = columns.find((column) => column.status === 'completed');

    assert.deepEqual(
      todo?.tasks.map((item) => item.task.id),
      ['t-1', 't-2', 't-3', 't-5'],
    );

    assert.deepEqual(
      completed?.tasks.map((item) => item.task.id),
      ['t-4'],
    );

    assert.deepEqual(
      items.map((item) => item.task.id),
      originalIds,
    );
  });
});
