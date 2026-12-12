import type { Comment, Project, UserRole } from 'taskflow/types/entities';

import type { SessionUser } from 'taskflow/types/session';

export type TaskAction =
  'view' | 'create' | 'edit' | 'delete' | 'assign' | 'workflow';

export type CommentAction = 'create' | 'edit' | 'delete';

const TASK_PERMISSIONS: Record<UserRole, readonly TaskAction[]> = {
  admin: ['view', 'create', 'edit', 'delete', 'assign', 'workflow'],

  manager: ['view', 'create', 'edit', 'assign', 'workflow'],

  member: ['view'],
};

export function canPerformTaskAction(
  role: UserRole | null | undefined,
  operation: TaskAction,
): boolean {
  if (!role) {
    return false;
  }

  return TASK_PERMISSIONS[role].includes(operation);
}

export function isTaskProjectWritable(
  project: Project | null | undefined,
): project is Project {
  return Boolean(project && project.status !== 'archived');
}

export function canPerformTaskActionInProject(
  role: UserRole | null | undefined,
  operation: TaskAction,
  project: Project | null | undefined,
): boolean {
  if (!canPerformTaskAction(role, operation)) {
    return false;
  }

  if (operation === 'view') {
    return true;
  }

  return isTaskProjectWritable(project);
}

export function canPerformCommentAction(
  user: SessionUser | null,
  operation: CommentAction,
  project: Project | null | undefined,
  comment?: Comment,
): boolean {
  if (!user || !isTaskProjectWritable(project)) {
    return false;
  }

  if (operation === 'create') {
    return true;
  }

  if (!comment) {
    return false;
  }

  return (
    comment.authorId === user.id ||
    (operation === 'delete' && user.role === 'admin')
  );
}
