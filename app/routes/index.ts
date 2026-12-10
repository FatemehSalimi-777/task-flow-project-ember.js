import AuthenticatedRoute from 'taskflow/utils/authenticated-route';
import { service } from '@ember/service';

import type ApiService from 'taskflow/services/api';
import type { DashboardModel } from 'taskflow/types/dashboard';

export default class IndexRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<DashboardModel | null> {
    try {
      const [projects, tasks, users] = await Promise.all([
        this.api.findAll('projects'),
        this.api.findAll('tasks'),
        this.api.findAll('users'),
      ]);

      const now = new Date();

      const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');

      const completedTasks = tasks.filter(
        (task) => task.status === 'completed',
      );

      const overdueTasks = tasks.filter(
        (task) =>
          task.status !== 'completed' &&
          task.dueDate !== null &&
          task.dueDate < today,
      );

      return {
        stats: {
          totalProjects: projects.length,
          totalTasks: tasks.length,
          completedTasks: completedTasks.length,
          overdueTasks: overdueTasks.length,
          activeMembers: users.filter((user) => user.active).length,
        },

        projects: projects.map((project) => {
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
        }),
      };
    } catch {
      return null;
    }
  }
}
