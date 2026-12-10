import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type {
  ProjectDetailsModel,
  ProjectDetailsTask,
  ProjectDetailsActivity,
} from 'taskflow/types/project-details';

function parseDate(value: string | null): Date | null {
  return value ? new Date(`${value}T12:00:00`) : null;
}

export default class ProjectDetailsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(params: {
    project_id: string;
  }): Promise<ProjectDetailsModel> {
    try {
      const projects = await this.api.findAll('projects', {
        id: params.project_id,
      });

      const project = projects.find((item) => item.id === params.project_id);

      if (!project) {
        return {
          details: null,
          errorKey: 'projects.details.not-found',
        };
      }

      const [tasks, users, teams, activityLogs] = await Promise.all([
        this.api.findAll('tasks', {
          projectId: project.id,
        }),

        this.api.findAll('users'),

        this.api.findAll('teams', {
          id: project.teamId,
        }),

        this.api.findAll('activityLogs', {
          projectId: project.id,
        }),
      ]);

      const projectTasks = tasks
        .filter((task) => task.projectId === project.id)
        .sort((a, b) => a.position - b.position);

      const completedTasks = projectTasks.filter(
        (task) => task.status === 'completed',
      ).length;

      const owner = users.find((user) => user.id === project.ownerId);

      const team = teams.find((item) => item.id === project.teamId);

      const members = users.filter((user) =>
        project.memberIds.includes(user.id),
      );

      const taskItems = projectTasks.map((task): ProjectDetailsTask => ({
        task,
        assigneeName:
          users.find((user) => user.id === task.assigneeId)?.name ?? null,

        statusKey: `dashboard.status.${task.status}`,
        priorityKey: `projects.priority.${task.priority}`,
        dueDate: parseDate(task.dueDate),
      }));

      const activities = activityLogs
        .filter((activity) => activity.projectId === project.id)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .map((activity): ProjectDetailsActivity => ({
          activity,

          userName:
            users.find((user) => user.id === activity.userId)?.name ?? null,

          entityName:
            activity.entityType === 'project' &&
            activity.entityId === project.id
              ? project.name
              : activity.entityType === 'task'
                ? (projectTasks.find((task) => task.id === activity.entityId)
                    ?.title ?? null)
                : null,

          actionKey: `dashboard.activity.${activity.action}`,

          entityTypeKey: `dashboard.entity.${activity.entityType}`,

          createdAt: new Date(activity.createdAt),
        }));

      return {
        details: {
          project,
          ownerName: owner?.name ?? null,
          teamName: team?.name ?? null,

          members,
          tasks: taskItems,
          activities,

          totalTasks: projectTasks.length,
          completedTasks,

          progress: projectTasks.length
            ? Math.round((completedTasks / projectTasks.length) * 100)
            : 0,

          startDate: parseDate(project.startDate),
          dueDate: parseDate(project.dueDate),

          createdAt: new Date(project.createdAt),
          updatedAt: new Date(project.updatedAt),

          statusKey: `projects.status.${project.status}`,
          priorityKey: `projects.priority.${project.priority}`,
        },

        errorKey: '',
      };
    } catch {
      return {
        details: null,
        errorKey: 'projects.details.load-error',
      };
    }
  }
}
