import AuthenticatedRoute from 'taskflow/utils/authenticated-route';
import { service } from '@ember/service';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import type {
  ActivityLog,
  Comment,
  Project,
  Task,
  TaskStatus,
} from 'taskflow/types/entities';

import type {
  DashboardActivity,
  DashboardModel,
  DashboardTask,
  TaskStatusSummary,
} from 'taskflow/types/dashboard';

const TASK_STATUS_CONFIG = [
  {
    status: 'todo',
    labelKey: 'dashboard.status.todo',
    colorClass: 'accent-info',
  },
  {
    status: 'in-progress',
    labelKey: 'dashboard.status.in-progress',
    colorClass: 'accent-brand',
  },
  {
    status: 'review',
    labelKey: 'dashboard.status.review',
    colorClass: 'accent-warning',
  },
  {
    status: 'completed',
    labelKey: 'dashboard.status.completed',
    colorClass: 'accent-success',
  },
] as const satisfies readonly {
  status: TaskStatus;
  labelKey: `dashboard.status.${TaskStatus}`;
  colorClass: string;
}[];

const ACTIVITY_ICONS: Record<
  ActivityLog['action'],
  DashboardActivity['iconName']
> = {
  created: 'plus',
  updated: 'pencil',
  deleted: 'trash-2',
};

function getTodayDate(): string {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function parseDateOnly(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

function compareDueDates(a: Task, b: Task): number {
  if (a.dueDate === null) return 1;
  if (b.dueDate === null) return -1;

  return a.dueDate.localeCompare(b.dueDate);
}

function createDashboardTask(task: Task, projects: Project[]): DashboardTask {
  return {
    task,
    projectName:
      projects.find((project) => project.id === task.projectId)?.name ?? null,
    dueDate: task.dueDate ? parseDateOnly(task.dueDate) : null,
    statusLabelKey: `dashboard.status.${task.status}`,
  };
}

function resolveEntityName(
  activity: ActivityLog,
  projects: Project[],
  tasks: Task[],
  comments: Comment[],
): string | null {
  switch (activity.entityType) {
    case 'project':
      return (
        projects.find((item) => item.id === activity.entityId)?.name ?? null
      );

    case 'task':
      return tasks.find((item) => item.id === activity.entityId)?.title ?? null;

    case 'comment':
      return (
        comments.find((item) => item.id === activity.entityId)?.body ?? null
      );
  }

  return null;
}

export default class IndexRoute extends AuthenticatedRoute {
  @service declare api: ApiService;
  @service declare session: SessionService;

  override async model(): Promise<DashboardModel | null> {
    try {
      const [projects, tasks, users, activityLogs, comments] =
        await Promise.all([
          this.api.findAll('projects'),
          this.api.findAll('tasks'),
          this.api.findAll('users'),
          this.api.findAll('activityLogs'),
          this.api.findAll('comments'),
        ]);

      const today = getTodayDate();

      // Existing dashboard statistics

      const completedTasks = tasks.filter(
        (task) => task.status === 'completed',
      );

      const overdueTasks = tasks.filter(
        (task) =>
          task.status !== 'completed' &&
          task.dueDate !== null &&
          task.dueDate < today,
      );

      const stats = {
        totalProjects: projects.length,
        totalTasks: tasks.length,
        completedTasks: completedTasks.length,
        overdueTasks: overdueTasks.length,
        activeMembers: users.filter((user) => user.active).length,
      };

      // Existing project progress

      const projectProgress = projects.map((project) => {
        const projectTasks = tasks.filter(
          (task) => task.projectId === project.id,
        );

        const completed = projectTasks.filter(
          (task) => task.status === 'completed',
        ).length;

        return {
          project,
          totalTasks: projectTasks.length,
          completedTasks: completed,
          progress: projectTasks.length
            ? Math.round((completed / projectTasks.length) * 100)
            : 0,
        };
      });

      // Task status distribution

      const statusDistribution: TaskStatusSummary[] = TASK_STATUS_CONFIG.map(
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

      // Current user's tasks

      const currentUserId = this.session.user?.id;

      const myTasks = tasks
        .filter((task) => task.assigneeId === currentUserId)
        .sort(compareDueDates)
        .slice(0, 5)
        .map((task) => createDashboardTask(task, projects));

      // Upcoming deadlines

      const upcomingDeadlines = tasks
        .filter(
          (task) =>
            task.status !== 'completed' &&
            task.dueDate !== null &&
            task.dueDate >= today,
        )
        .sort(compareDueDates)
        .slice(0, 5)
        .map((task) => createDashboardTask(task, projects));

      // Recent activity

      const recentActivity: DashboardActivity[] = [...activityLogs]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 5)
        .map((activity) => {
          const userName =
            users.find((user) => user.id === activity.userId)?.name ?? null;

          const projectName =
            projects.find((project) => project.id === activity.projectId)
              ?.name ?? null;

          const entityName = resolveEntityName(
            activity,
            projects,
            tasks,
            comments,
          );

          const actionKey: DashboardActivity['actionKey'] = `dashboard.activity.${activity.action}`;

          const entityTypeKey: DashboardActivity['entityTypeKey'] = `dashboard.entity.${activity.entityType}`;

          return {
            id: activity.id,
            userName,
            actionKey,
            entityTypeKey,
            entityName: entityName?.trim().slice(0, 80) || null,
            projectName,
            createdAt: new Date(activity.createdAt),
            createdAtIso: activity.createdAt,
            iconName: ACTIVITY_ICONS[activity.action],
          };
        });

      return {
        stats,
        projects: projectProgress,
        statusDistribution,
        myTasks,
        upcomingDeadlines,
        recentActivity,
      };
    } catch {
      return null;
    }
  }
}
