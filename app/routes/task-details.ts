import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type {
  TaskDetailsModel,
  TaskDetailsComment,
  TaskDetailsActivity,
} from 'taskflow/types/task-details';

export default class TaskDetailsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(params: { task_id: string }): Promise<TaskDetailsModel> {
    try {
      const tasks = await this.api.findAll('tasks', {
        id: params.task_id,
      });

      const task = tasks.find((item) => item.id === params.task_id);

      if (!task) {
        return {
          details: null,
          errorKey: 'tasks.details.not-found',
        };
      }

      const [projects, users, comments, activityLogs] = await Promise.all([
        this.api.findAll('projects', {
          id: task.projectId,
        }),

        this.api.findAll('users'),

        this.api.findAll('comments', {
          taskId: task.id,
        }),

        this.api.findAll('activityLogs', {
          projectId: task.projectId,
        }),
      ]);

      const project =
        projects.find((item) => item.id === task.projectId) ?? null;

      const usersById = new Map(users.map((user) => [user.id, user]));

      const assignee = task.assigneeId
        ? (usersById.get(task.assigneeId) ?? null)
        : null;

      const reporter = usersById.get(task.reporterId) ?? null;

      const taskComments = comments
        .filter((comment) => comment.taskId === task.id)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );

      const commentIds = new Set(taskComments.map((comment) => comment.id));

      const commentItems = taskComments.map((comment): TaskDetailsComment => ({
        comment,

        authorName: usersById.get(comment.authorId)?.name ?? null,

        createdAt: new Date(comment.createdAt),
        updatedAt: new Date(comment.updatedAt),
      }));

      const activities = activityLogs
        .filter(
          (activity) =>
            activity.projectId === task.projectId &&
            ((activity.entityType === 'task' &&
              activity.entityId === task.id) ||
              (activity.entityType === 'comment' &&
                commentIds.has(activity.entityId))),
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .map((activity): TaskDetailsActivity => ({
          activity,

          userName: usersById.get(activity.userId)?.name ?? null,

          actionKey: `dashboard.activity.${activity.action}`,

          entityTypeKey: `dashboard.entity.${activity.entityType}`,

          createdAt: new Date(activity.createdAt),
        }));

      return {
        details: {
          task,
          project,
          assignee,
          reporter,

          projectName: project?.name ?? null,
          assigneeName: assignee?.name ?? null,

          dueDate: task.dueDate ? new Date(`${task.dueDate}T12:00:00`) : null,

          statusKey: `dashboard.status.${task.status}`,

          priorityKey: `projects.priority.${task.priority}`,

          comments: commentItems,
          activities,

          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
        },

        errorKey: '',
      };
    } catch {
      return {
        details: null,
        errorKey: 'tasks.details.load-error',
      };
    }
  }
}
