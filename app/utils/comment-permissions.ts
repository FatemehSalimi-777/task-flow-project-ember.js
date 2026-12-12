import type { Comment, Project } from 'taskflow/types/entities';

import type { SessionUser } from 'taskflow/types/session';

import { canPerformCommentAction } from 'taskflow/utils/task-permissions';

export function canCreateComment(
  user: SessionUser | null,
  project: Project | null,
): boolean {
  return canPerformCommentAction(user, 'create', project);
}

export function canEditComment(
  user: SessionUser | null,
  project: Project | null,
  comment: Comment,
): boolean {
  return canPerformCommentAction(user, 'edit', project, comment);
}

export function canDeleteComment(
  user: SessionUser | null,
  project: Project | null,
  comment: Comment,
): boolean {
  return canPerformCommentAction(user, 'delete', project, comment);
}
