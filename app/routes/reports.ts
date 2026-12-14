import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type { Priority, Task, TaskStatus } from 'taskflow/types/entities';

import type {
  ReportsModel,
  ReportsPrioritySummary,
  ReportsStatusSummary,
} from 'taskflow/types/reports';

const TASK_STATUS_CONFIG = [
  {
    status: 'todo',
    labelKey: 'dashboard.status.todo',
  },
  {
    status: 'in-progress',
    labelKey: 'dashboard.status.in-progress',
  },
  {
    status: 'review',
    labelKey: 'dashboard.status.review',
  },
  {
    status: 'completed',
    labelKey: 'dashboard.status.completed',
  },
] as const satisfies readonly {
  status: TaskStatus;
  labelKey: `dashboard.status.${TaskStatus}`;
}[];

const TASK_PRIORITY_CONFIG = [
  {
    priority: 'urgent',
    labelKey: 'projects.priority.urgent',
  },
  {
    priority: 'high',
    labelKey: 'projects.priority.high',
  },
  {
    priority: 'medium',
    labelKey: 'projects.priority.medium',
  },
  {
    priority: 'low',
    labelKey: 'projects.priority.low',
  },
] as const satisfies readonly {
  priority: Priority;
  labelKey: `projects.priority.${Priority}`;
}[];

function getTodayDate(): string {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function isOverdue(task: Task, today: string): boolean {
  return (
    task.status !== 'completed' && task.dueDate !== null && task.dueDate < today
  );
}

export default class ReportsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<ReportsModel | null> {
    try {
      const [projects, tasks, users] = await Promise.all([
        this.api.findAll('projects'),
        this.api.findAll('tasks'),
        this.api.findAll('users'),
      ]);

      const today = getTodayDate();

      const completedTasks = tasks.filter(
        (task) => task.status === 'completed',
      );

      const overdueTasks = tasks.filter((task) => isOverdue(task, today));

      const stats = {
        totalProjects: projects.length,
        totalTasks: tasks.length,
        completedTasks: completedTasks.length,
        openTasks: tasks.length - completedTasks.length,
        overdueTasks: overdueTasks.length,
        unassignedTasks: tasks.filter((task) => task.assigneeId === null)
          .length,
        completionRate: tasks.length
          ? Math.round((completedTasks.length / tasks.length) * 100)
          : 0,
        estimatedHours: tasks.reduce(
          (total, task) => total + task.estimatedHours,
          0,
        ),
        activeMembers: users.filter((user) => user.active).length,
      };

      const statusDistribution: ReportsStatusSummary[] = TASK_STATUS_CONFIG.map(
        (config) => {
          const count = tasks.filter(
            (task) => task.status === config.status,
          ).length;

          return {
            ...config,
            count,
            percentage: tasks.length
              ? Math.round((count / tasks.length) * 100)
              : 0,
          };
        },
      );

      const priorityDistribution: ReportsPrioritySummary[] =
        TASK_PRIORITY_CONFIG.map((config) => {
          const count = tasks.filter(
            (task) => task.priority === config.priority,
          ).length;

          return {
            ...config,
            count,
            percentage: tasks.length
              ? Math.round((count / tasks.length) * 100)
              : 0,
          };
        });

      const projectSummaries = projects.map((project) => {
        const projectTasks = tasks.filter(
          (task) => task.projectId === project.id,
        );

        const completed = projectTasks.filter(
          (task) => task.status === 'completed',
        ).length;

        const overdue = projectTasks.filter((task) =>
          isOverdue(task, today),
        ).length;

        return {
          project,
          totalTasks: projectTasks.length,
          completedTasks: completed,
          overdueTasks: overdue,
          progress: projectTasks.length
            ? Math.round((completed / projectTasks.length) * 100)
            : 0,
        };
      });

      const memberSummaries = users
        .map((user) => {
          const assignedTasks = tasks.filter(
            (task) => task.assigneeId === user.id,
          );

          return {
            user,
            assignedTasks: assignedTasks.length,
            completedTasks: assignedTasks.filter(
              (task) => task.status === 'completed',
            ).length,
            activeTasks: assignedTasks.filter(
              (task) => task.status !== 'completed',
            ).length,
            overdueTasks: assignedTasks.filter((task) => isOverdue(task, today))
              .length,
            estimatedHours: assignedTasks.reduce(
              (total, task) => total + task.estimatedHours,
              0,
            ),
          };
        })
        .sort(
          (a, b) =>
            b.assignedTasks - a.assignedTasks ||
            a.user.name.localeCompare(b.user.name),
        );

      return {
        stats,
        statusDistribution,
        priorityDistribution,
        projects: projectSummaries,
        members: memberSummaries,
      };
    } catch {
      return null;
    }
  }
}
