import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';
import type { ProjectsModel } from 'taskflow/types/projects';

export default class ProjectsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<ProjectsModel | null> {
    try {
      const [projects, tasks, users] = await Promise.all([
        this.api.findAll('projects'),
        this.api.findAll('tasks'),
        this.api.findAll('users'),
      ]);

      return {
        projects: projects.map((project) => {
          const projectTasks = tasks.filter(
            (task) => task.projectId === project.id,
          );

          const completedTasks = projectTasks.filter(
            (task) => task.status === 'completed',
          ).length;

          const owner = users.find((user) => user.id === project.ownerId);

          return {
            project,
            ownerName: owner?.name ?? null,
            totalTasks: projectTasks.length,
            completedTasks,
            progress: projectTasks.length
              ? Math.round((completedTasks / projectTasks.length) * 100)
              : 0,
            dueDate: project.dueDate
              ? new Date(`${project.dueDate}T12:00:00`)
              : null,
            statusKey: `projects.status.${project.status}`,
            priorityKey: `projects.priority.${project.priority}`,
          };
        }),
      };
    } catch {
      return null;
    }
  }
}
