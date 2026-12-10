import type {
  ActivityLog,
  Project,
  Task,
  TaskStatus,
} from 'taskflow/types/entities';

export interface DashboardStats {
  totalProjects: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  activeMembers: number;
}

export interface ProjectProgress {
  project: Project;
  totalTasks: number;
  completedTasks: number;
  progress: number;
}

export interface DashboardTask {
  task: Task;
  projectName: string | null;
  dueDate: Date | null;
  statusLabelKey: `dashboard.status.${TaskStatus}`;
}

export interface TaskStatusSummary {
  status: TaskStatus;
  labelKey: `dashboard.status.${TaskStatus}`;
  count: number;
  percentage: number;
  colorClass: string;
}

export interface DashboardActivity {
  id: string;
  userName: string | null;
  actionKey: `dashboard.activity.${ActivityLog['action']}`;
  entityTypeKey: `dashboard.entity.${ActivityLog['entityType']}`;
  entityName: string | null;
  projectName: string | null;
  createdAt: Date;
  createdAtIso: string;
  iconName: 'plus' | 'pencil' | 'trash-2';
}

export interface DashboardModel {
  stats: DashboardStats;
  projects: ProjectProgress[];
  statusDistribution: TaskStatusSummary[];
  myTasks: DashboardTask[];
  upcomingDeadlines: DashboardTask[];
  recentActivity: DashboardActivity[];
}
