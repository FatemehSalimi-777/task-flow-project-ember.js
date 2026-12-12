import type {
  Task,
  TaskStatus,
  Priority,
  Project,
  User,
} from 'taskflow/types/entities';

export const TASK_STATUSES: readonly TaskStatus[] = [
  'todo',
  'in-progress',
  'review',
  'completed',
];

export const TASK_PRIORITIES: readonly Priority[] = [
  'low',
  'medium',
  'high',
  'urgent',
];

export interface TaskListItem {
  task: Task;
  projectName: string | null;
  assigneeName: string | null;
  dueDate: Date | null;
  statusKey: `dashboard.status.${TaskStatus}`;
  priorityKey: `projects.priority.${Priority}`;
}

export interface TasksModel {
  tasks: TaskListItem[];
  projects: Project[];
  users: User[];
}
