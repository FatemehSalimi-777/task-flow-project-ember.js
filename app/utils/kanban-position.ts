import type { Task } from 'taskflow/types/entities';

import type { KanbanDropTarget } from 'taskflow/types/kanban';

import { getNextTaskPosition } from 'taskflow/utils/task-position';

export type KanbanMovePlan =
  | { kind: 'move'; position: number }
  | { kind: 'noop' }
  | { kind: 'invalid' }
  | { kind: 'position-exhausted' };

export function planKanbanMove(
  tasks: readonly Task[],
  taskId: string,
  target: KanbanDropTarget,
): KanbanMovePlan {
  const movingTask = tasks.find((task) => task.id === taskId);

  if (!movingTask) {
    return { kind: 'invalid' };
  }

  const destination = tasks
    .filter(
      (task) =>
        task.projectId === movingTask.projectId &&
        task.status === target.status,
    )
    .sort((first, second) => {
      const positionOrder = first.position - second.position;

      return positionOrder || first.id.localeCompare(second.id);
    });

  if (
    !Number.isFinite(movingTask.position) ||
    destination.some((task) => !Number.isFinite(task.position))
  ) {
    return { kind: 'invalid' };
  }

  const originalIndex = destination.findIndex((task) => task.id === taskId);

  const siblings = destination.filter((task) => task.id !== taskId);

  let insertIndex = siblings.length;

  if (target.placement !== 'end') {
    if (target.anchorId === taskId && movingTask.status === target.status) {
      return { kind: 'noop' };
    }

    const anchorIndex = siblings.findIndex(
      (task) => task.id === target.anchorId,
    );

    if (anchorIndex === -1) {
      return { kind: 'invalid' };
    }

    insertIndex = target.placement === 'before' ? anchorIndex : anchorIndex + 1;
  }

  if (movingTask.status === target.status && originalIndex === insertIndex) {
    return { kind: 'noop' };
  }

  const previous = siblings[insertIndex - 1];
  const next = siblings[insertIndex];

  let position: number;

  if (previous && next) {
    position = previous.position / 2 + next.position / 2;
  } else if (next) {
    position = next.position > 0 ? next.position / 2 : next.position - 1;
  } else {
    position = getNextTaskPosition(
      tasks,
      movingTask.projectId,
      target.status,
      movingTask.id,
    );
  }

  if (
    !Number.isFinite(position) ||
    (previous && position <= previous.position) ||
    (next && position >= next.position)
  ) {
    return { kind: 'position-exhausted' };
  }

  return {
    kind: 'move',
    position,
  };
}
