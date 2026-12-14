import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';

import type {
  CalendarEvent,
  CalendarEventKind,
  CalendarModel,
} from 'taskflow/types/calendar';

const EVENT_ORDER: Record<CalendarEventKind, number> = {
  'project-start': 0,
  'task-deadline': 1,
  'project-deadline': 2,
};

export default class CalendarRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<CalendarModel | null> {
    try {
      const [tasks, projects] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
      ]);

      const projectNames = new Map(
        projects.map((project) => [project.id, project.name]),
      );

      const events: CalendarEvent[] = [];

      // Task deadlines
      for (const task of tasks) {
        if (!task.dueDate) {
          continue;
        }

        events.push({
          id: `task:${task.id}:deadline`,
          kind: 'task-deadline',
          date: task.dueDate,
          title: task.title,
          taskId: task.id,
          projectId: task.projectId,
          projectName: projectNames.get(task.projectId) ?? null,
          status: task.status,
        });
      }

      // Project start dates and deadlines
      for (const project of projects) {
        if (project.startDate) {
          events.push({
            id: `project:${project.id}:start`,
            kind: 'project-start',
            date: project.startDate,
            title: project.name,
            projectId: project.id,
            status: project.status,
          });
        }

        if (project.dueDate) {
          events.push({
            id: `project:${project.id}:deadline`,
            kind: 'project-deadline',
            date: project.dueDate,
            title: project.name,
            projectId: project.id,
            status: project.status,
          });
        }
      }

      // Sort by date and event priority
      events.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          EVENT_ORDER[a.kind] - EVENT_ORDER[b.kind] ||
          a.title.localeCompare(b.title),
      );

      return { events };
    } catch {
      return null;
    }
  }
}
