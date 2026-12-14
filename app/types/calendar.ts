import type { TaskStatus, ProjectStatus } from 'taskflow/types/entities';

export type CalendarEventKind =
  'task-deadline' | 'project-start' | 'project-deadline';

export interface CalendarTaskEvent {
  id: string;
  kind: 'task-deadline';
  date: string;
  title: string;
  taskId: string;
  projectId: string;
  projectName: string | null;
  status: TaskStatus;
}

export interface CalendarProjectEvent {
  id: string;
  kind: 'project-start' | 'project-deadline';
  date: string;
  title: string;
  projectId: string;
  status: ProjectStatus;
}

export type CalendarEvent = CalendarTaskEvent | CalendarProjectEvent;

export interface CalendarModel {
  events: CalendarEvent[];
}
