import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type { TaskListItem } from 'taskflow/types/tasks';
import type { KanbanModel } from 'taskflow/types/kanban';

import { buildKanbanColumns } from 'taskflow/utils/kanban-columns';

export default class KanbanRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<KanbanModel | null> {
    try {
      const [tasks, projects, users] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
        this.api.findAll('users'),
      ]);

      const projectsById = new Map(
        projects.map((project) => [project.id, project]),
      );

      const usersById = new Map(users.map((user) => [user.id, user]));

      const items: TaskListItem[] = tasks.map((task) => ({
        task,

        projectName: projectsById.get(task.projectId)?.name ?? null,

        assigneeName: task.assigneeId
          ? (usersById.get(task.assigneeId)?.name ?? null)
          : null,

        dueDate: task.dueDate ? new Date(`${task.dueDate}T12:00:00`) : null,

        statusKey: `dashboard.status.${task.status}`,

        priorityKey: `projects.priority.${task.priority}`,
      }));

      return {
        tasks: items,
        projects,
        users,
        columns: buildKanbanColumns(items),
      };
    } catch {
      return null;
    }
  }
}
