import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type { TasksModel, TaskListItem } from 'taskflow/types/tasks';

export default class TasksRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<TasksModel | null> {
    try {
      const [tasks, projects, users] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
        this.api.findAll('users'),
      ]);

      const projectNames = new Map(
        projects.map((project) => [project.id, project.name]),
      );

      const userNames = new Map(users.map((user) => [user.id, user.name]));

      const taskItems = tasks.map((task): TaskListItem => ({
        task,

        projectName: projectNames.get(task.projectId) ?? null,

        assigneeName: task.assigneeId
          ? (userNames.get(task.assigneeId) ?? null)
          : null,

        dueDate: task.dueDate ? new Date(`${task.dueDate}T12:00:00`) : null,

        statusKey: `dashboard.status.${task.status}`,

        priorityKey: `projects.priority.${task.priority}`,
      }));

      return {
        tasks: taskItems,
        projects,
        users,
      };
    } catch {
      return null;
    }
  }
}
