import type { Project, ProjectStatus, Priority } from 'taskflow/types/entities';

export interface ProjectListItem {
  project: Project;
  ownerName: string | null;
  totalTasks: number;
  completedTasks: number;
  progress: number;
  dueDate: Date | null;
  statusKey: `projects.status.${ProjectStatus}`;
  priorityKey: `projects.priority.${Priority}`;
}

export interface ProjectsModel {
  projects: ProjectListItem[];
}

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'planning',
  'active',
  'on-hold',
  'completed',
  'archived',
];

export const PROJECT_PRIORITIES: readonly Priority[] = [
  'low',
  'medium',
  'high',
  'urgent',
];

export type ProjectLifecycleAction = 'archive' | 'restore' | 'delete';

export interface ProjectLifecycleRequest {
  project: Project;
  action: ProjectLifecycleAction;
}

export type ProjectLifecycleResult =
  | {
      action: 'archive' | 'restore';
      project: Project;
    }
  | {
      action: 'delete';
      id: string;
    };
