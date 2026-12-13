import type { TaskStatus } from 'taskflow/types/entities';

import type { TaskListItem, TasksModel } from 'taskflow/types/tasks';

export interface KanbanCardItem extends TaskListItem {
  canDrag?: boolean;
}

export interface KanbanColumn {
  status: TaskStatus;
  statusKey: `dashboard.status.${TaskStatus}`;
  tasks: KanbanCardItem[];
}

export interface KanbanModel extends TasksModel {
  columns: KanbanColumn[];
}

export type KanbanDropTarget =
  | {
      status: TaskStatus;
      anchorId: null;
      placement: 'end';
    }
  | {
      status: TaskStatus;
      anchorId: string;
      placement: 'before' | 'after';
    };

export interface KanbanDragState {
  model: KanbanModel;
  taskId: string;
  target: KanbanDropTarget | null;
}
