import type ApiService from 'taskflow/services/api';
import type { EntityId } from 'taskflow/types/entities';

export const TASK_CASCADE_RESOURCES = [
  'notifications',
  'activityLogs',
  'comments',
] as const;

export type TaskCascadeResource = (typeof TASK_CASCADE_RESOURCES)[number];

export type TaskDeletionPlan = Record<TaskCascadeResource, EntityId[]>;

export async function getTaskDeletionPlan(
  api: ApiService,
  taskId: EntityId,
): Promise<TaskDeletionPlan> {
  const [comments, activityLogs, notifications] = await Promise.all([
    api.findAll('comments'),
    api.findAll('activityLogs'),
    api.findAll('notifications'),
  ]);

  const commentIds = new Set(
    comments
      .filter((comment) => comment.taskId === taskId)
      .map((comment) => comment.id),
  );

  function isRelated(
    entityType: 'project' | 'task' | 'comment',
    entityId: EntityId,
  ): boolean {
    return (
      (entityType === 'task' && entityId === taskId) ||
      (entityType === 'comment' && commentIds.has(entityId))
    );
  }

  return {
    comments: [...commentIds],

    activityLogs: activityLogs
      .filter((activity) => isRelated(activity.entityType, activity.entityId))
      .map((activity) => activity.id),

    notifications: notifications
      .filter((notification) =>
        isRelated(notification.entityType, notification.entityId),
      )
      .map((notification) => notification.id),
  };
}

export function countTaskDependencies(plan: TaskDeletionPlan): number {
  return TASK_CASCADE_RESOURCES.reduce(
    (total, resource) => total + plan[resource].length,
    0,
  );
}

export function isSameTaskDeletionPlan(
  first: TaskDeletionPlan,
  second: TaskDeletionPlan,
): boolean {
  return TASK_CASCADE_RESOURCES.every((resource) => {
    const firstIds = [...first[resource]].sort();
    const secondIds = [...second[resource]].sort();

    return (
      firstIds.length === secondIds.length &&
      firstIds.every((id, index) => id === secondIds[index])
    );
  });
}
