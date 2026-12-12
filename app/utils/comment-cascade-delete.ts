import type ApiService from 'taskflow/services/api';
import type { EntityId } from 'taskflow/types/entities';

export const COMMENT_CASCADE_RESOURCES = [
  'notifications',
  'activityLogs',
] as const;

export type CommentCascadeResource = (typeof COMMENT_CASCADE_RESOURCES)[number];

export type CommentDeletionPlan = Record<CommentCascadeResource, EntityId[]>;

export async function getCommentDeletionPlan(
  api: ApiService,
  commentId: EntityId,
): Promise<CommentDeletionPlan> {
  const [notifications, activityLogs] = await Promise.all([
    api.findAll('notifications'),
    api.findAll('activityLogs'),
  ]);

  return {
    notifications: notifications
      .filter(
        (item) => item.entityType === 'comment' && item.entityId === commentId,
      )
      .map((item) => item.id),

    activityLogs: activityLogs
      .filter(
        (item) => item.entityType === 'comment' && item.entityId === commentId,
      )
      .map((item) => item.id),
  };
}

export function countCommentDependencies(plan: CommentDeletionPlan): number {
  return COMMENT_CASCADE_RESOURCES.reduce(
    (total, resource) => total + plan[resource].length,
    0,
  );
}

export function isSameCommentDeletionPlan(
  first: CommentDeletionPlan,
  second: CommentDeletionPlan,
): boolean {
  return COMMENT_CASCADE_RESOURCES.every((resource) => {
    const firstIds = [...first[resource]].sort();
    const secondIds = [...second[resource]].sort();

    return (
      firstIds.length === secondIds.length &&
      firstIds.every((id, index) => id === secondIds[index])
    );
  });
}
