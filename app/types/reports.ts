import type {
  Priority,
  Project,
  TaskStatus,
  User,
} from 'taskflow/types/entities';

export interface ReportsStats {
  totalProjects: number;
  totalTasks: number;
  completedTasks: number;
  openTasks: number;
  overdueTasks: number;
  unassignedTasks: number;
  completionRate: number;
  estimatedHours: number;
  activeMembers: number;
}

export interface ReportsStatusSummary {
  status: TaskStatus;
  labelKey: `dashboard.status.${TaskStatus}`;
  count: number;
  percentage: number;
}

export interface ReportsPrioritySummary {
  priority: Priority;
  labelKey: `projects.priority.${Priority}`;
  count: number;
  percentage: number;
}

export interface ReportsProjectSummary {
  project: Project;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  progress: number;
}

export interface ReportsMemberSummary {
  user: User;
  assignedTasks: number;
  completedTasks: number;
  activeTasks: number;
  overdueTasks: number;
  estimatedHours: number;
}

export interface ReportsModel {
  stats: ReportsStats;
  statusDistribution: ReportsStatusSummary[];
  priorityDistribution: ReportsPrioritySummary[];
  projects: ReportsProjectSummary[];
  members: ReportsMemberSummary[];
}
