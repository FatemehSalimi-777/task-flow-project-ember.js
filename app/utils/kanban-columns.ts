import { TASK_STATUSES, type TaskListItem } from 'taskflow/types/tasks';

import type { KanbanColumn } from 'taskflow/types/kanban';

export function buildKanbanColumns(
  items: readonly TaskListItem[],
): KanbanColumn[] {
  return TASK_STATUSES.map<KanbanColumn>((status) => {
    const tasks = items
      .filter((item) => item.task.status === status)
      .sort((first, second) => {
        const projectOrder = first.task.projectId.localeCompare(
          second.task.projectId,
        );

        if (projectOrder !== 0) {
          return projectOrder;
        }

        const positionOrder = first.task.position - second.task.position;

        if (positionOrder !== 0) {
          return positionOrder;
        }

        return first.task.id.localeCompare(second.task.id);
      });

    return {
      status,
      statusKey: `dashboard.status.${status}`,
      tasks,
    };
  });
}
