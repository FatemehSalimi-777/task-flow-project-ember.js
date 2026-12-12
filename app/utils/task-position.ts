import type { EntityId, Task, TaskStatus } from 'taskflow/types/entities';

export const TASK_POSITION_STEP = 1000;

export function getNextTaskPosition(
  tasks: readonly Task[],
  projectId: EntityId,
  status: TaskStatus,
  excludeTaskId?: EntityId,
): number {
  const lastPosition = tasks
    .filter(
      (task) =>
        task.id !== excludeTaskId &&
        task.projectId === projectId &&
        task.status === status,
    )
    .reduce((max, task) => Math.max(max, task.position), 0);

  return lastPosition + TASK_POSITION_STEP;
}
