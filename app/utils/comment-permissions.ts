import type { Comment, Project } from 'taskflow/types/entities';

import type { SessionUser } from 'taskflow/types/session';

export function canCreateComment(
  user: SessionUser | null,
  project: Project | null,
): boolean {
  return Boolean(user && project && project.status !== 'archived');
}

export function canEditComment(
  user: SessionUser | null,
  project: Project | null,
  comment: Comment,
): boolean {
  return canCreateComment(user, project) && user?.id === comment.authorId;
}

export function canDeleteComment(
  user: SessionUser | null,
  project: Project | null,
  comment: Comment,
): boolean {
  return (
    canCreateComment(user, project) &&
    (user?.id === comment.authorId || user?.role === 'admin')
  );
}
