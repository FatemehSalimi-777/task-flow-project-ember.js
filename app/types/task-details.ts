import type {
  ActivityLog,
  Comment,
  Project,
  User,
} from 'taskflow/types/entities';

import type { TaskListItem } from 'taskflow/types/tasks';

export interface TaskDetailsComment {
  comment: Comment;
  authorName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskDetailsActivity {
  activity: ActivityLog;
  userName: string | null;
  actionKey: `dashboard.activity.${ActivityLog['action']}`;
  entityTypeKey: `dashboard.entity.${ActivityLog['entityType']}`;
  createdAt: Date;
}

export interface TaskDetails extends TaskListItem {
  project: Project | null;
  assignee: User | null;
  reporter: User | null;

  comments: TaskDetailsComment[];
  activities: TaskDetailsActivity[];

  createdAt: Date;
  updatedAt: Date;
}

export interface TaskDetailsModel {
  details: TaskDetails | null;
  errorKey: string;
}
