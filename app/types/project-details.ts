import type {
  ActivityLog,
  Project,
  ProjectStatus,
  Priority,
  Task,
  TaskStatus,
  User,
} from 'taskflow/types/entities';

export interface ProjectDetailsTask {
  task: Task;
  assigneeName: string | null;
  statusKey: `dashboard.status.${TaskStatus}`;
  priorityKey: `projects.priority.${Priority}`;
  dueDate: Date | null;
}

export interface ProjectDetailsActivity {
  activity: ActivityLog;
  userName: string | null;
  entityName: string | null;
  actionKey: `dashboard.activity.${ActivityLog['action']}`;
  entityTypeKey: `dashboard.entity.${ActivityLog['entityType']}`;
  createdAt: Date;
}

export interface ProjectDetails {
  project: Project;
  ownerName: string | null;
  teamName: string | null;

  members: User[];
  tasks: ProjectDetailsTask[];
  activities: ProjectDetailsActivity[];

  totalTasks: number;
  completedTasks: number;
  progress: number;

  startDate: Date | null;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;

  statusKey: `projects.status.${ProjectStatus}`;
  priorityKey: `projects.priority.${Priority}`;
}

export interface ProjectDetailsModel {
  details: ProjectDetails | null;
  errorKey: string;
}
