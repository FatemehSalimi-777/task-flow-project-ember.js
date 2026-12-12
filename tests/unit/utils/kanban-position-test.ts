import { module, test } from 'qunit';

import type { Task, TaskStatus } from 'taskflow/types/entities';

import { planKanbanMove } from 'taskflow/utils/kanban-position';

function createTask(
  id: string,
  status: TaskStatus,
  position: number,
  projectId = 'p-1',
): Task {
  return {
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
  };
}

module('Unit | Utility | kanban-position', function () {
  test('it calculates a position between two tasks', function (assert) {
    const tasks = [
      createTask('a', 'in-progress', 1000),
      createTask('b', 'in-progress', 2000),
      createTask('c', 'todo', 1000),
    ];

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: 'b',
        placement: 'before',
      }),
      { kind: 'move', position: 1500 },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: 'a',
        placement: 'after',
      }),
      { kind: 'move', position: 1500 },
    );
  });

  test('it handles the first position, last position and empty columns', function (assert) {
    const tasks = [
      createTask('a', 'in-progress', 1000),
      createTask('b', 'todo', 1000),
    ];

    assert.deepEqual(
      planKanbanMove(tasks, 'b', {
        status: 'in-progress',
        anchorId: 'a',
        placement: 'before',
      }),
      { kind: 'move', position: 500 },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'b', {
        status: 'in-progress',
        anchorId: 'a',
        placement: 'after',
      }),
      { kind: 'move', position: 2000 },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'b', {
        status: 'review',
        anchorId: null,
        placement: 'end',
      }),
      { kind: 'move', position: 1000 },
    );
  });

  test('it supports reordering inside the same column', function (assert) {
    const tasks = [
      createTask('a', 'todo', 1000),
      createTask('b', 'todo', 2000),
      createTask('c', 'todo', 3000),
    ];

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'todo',
        anchorId: 'b',
        placement: 'before',
      }),
      { kind: 'move', position: 1500 },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'a', {
        status: 'todo',
        anchorId: 'b',
        placement: 'after',
      }),
      { kind: 'move', position: 2500 },
    );
  });

  test('it detects movements that do not change the order', function (assert) {
    const tasks = [
      createTask('a', 'todo', 1000),
      createTask('b', 'todo', 2000),
    ];

    assert.deepEqual(
      planKanbanMove(tasks, 'a', {
        status: 'todo',
        anchorId: 'b',
        placement: 'before',
      }),
      { kind: 'noop' },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'b', {
        status: 'todo',
        anchorId: null,
        placement: 'end',
      }),
      { kind: 'noop' },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'a', {
        status: 'todo',
        anchorId: 'a',
        placement: 'after',
      }),
      { kind: 'noop' },
    );
  });

  test('it isolates positions by project and rejects invalid anchors', function (assert) {
    const tasks = [
      createTask('a', 'in-progress', 1000),
      createTask('b', 'in-progress', 2000),
      createTask('c', 'todo', 1000),
      createTask('foreign', 'in-progress', 9000, 'p-2'),
    ];

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: null,
        placement: 'end',
      }),
      { kind: 'move', position: 3000 },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: 'foreign',
        placement: 'before',
      }),
      { kind: 'invalid' },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: 'missing',
        placement: 'after',
      }),
      { kind: 'invalid' },
    );

    assert.deepEqual(
      planKanbanMove(tasks, 'missing', {
        status: 'todo',
        anchorId: null,
        placement: 'end',
      }),
      { kind: 'invalid' },
    );
  });

  test('it rejects exhausted positions without mutating tasks', function (assert) {
    const tasks = [
      createTask('a', 'in-progress', 1000),
      createTask('b', 'in-progress', 1000),
      createTask('c', 'todo', 1000),
    ];

    const original = tasks.map((task) => ({ ...task }));

    assert.deepEqual(
      planKanbanMove(tasks, 'c', {
        status: 'in-progress',
        anchorId: 'b',
        placement: 'before',
      }),
      { kind: 'position-exhausted' },
    );

    assert.deepEqual(tasks, original);

    const preciseTasks = [
      createTask('a', 'in-progress', 1),
      createTask('b', 'in-progress', 1 + Number.EPSILON),
      createTask('c', 'todo', 1000),
    ];

    assert.deepEqual(
      planKanbanMove(preciseTasks, 'c', {
        status: 'in-progress',
        anchorId: 'b',
        placement: 'before',
      }),
      { kind: 'position-exhausted' },
    );
  });
});
