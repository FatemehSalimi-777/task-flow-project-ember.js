import type { TaskStatus } from 'taskflow/types/entities';

import type { TaskListItem, TasksModel } from 'taskflow/types/tasks';

export interface KanbanColumn {
  status: TaskStatus;
  statusKey: `dashboard.status.${TaskStatus}`;
  tasks: TaskListItem[];
}

export interface KanbanModel extends TasksModel {
  columns: KanbanColumn[];
}

export interface KanbanDragState {
  model: KanbanModel;
  taskId: string;
  targetStatus: TaskStatus | null;
}
