import type { Project } from 'taskflow/types/entities';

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

export interface DashboardModel {
  stats: DashboardStats;
  projects: ProjectProgress[];
}
