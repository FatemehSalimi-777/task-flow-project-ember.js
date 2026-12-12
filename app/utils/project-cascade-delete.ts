import type ApiService from 'taskflow/services/api';
import type { EntityId } from 'taskflow/types/entities';

export const CASCADE_RESOURCES = [
  'notifications',
  'activityLogs',
  'comments',
  'tasks',
] as const;

export type CascadeResource = (typeof CASCADE_RESOURCES)[number];

export type ProjectDeletionPlan = Record<CascadeResource, EntityId[]>;

export async function getProjectDeletionPlan(
  api: ApiService,
  projectId: EntityId,
): Promise<ProjectDeletionPlan> {
  const [tasks, comments, activityLogs, notifications] = await Promise.all([
    api.findAll('tasks'),
    api.findAll('comments'),
    api.findAll('activityLogs'),
    api.findAll('notifications'),
  ]);

  const taskIds = new Set(
    tasks.filter((task) => task.projectId === projectId).map((task) => task.id),
  );

  const commentIds = new Set(
    comments
      .filter((comment) => taskIds.has(comment.taskId))
      .map((comment) => comment.id),
  );

  function isRelated(
    entityType: 'project' | 'task' | 'comment',
    entityId: EntityId,
  ): boolean {
    switch (entityType) {
      case 'project':
        return entityId === projectId;

      case 'task':
        return taskIds.has(entityId);

      case 'comment':
        return commentIds.has(entityId);
    }
  }

  return {
    notifications: notifications
      .filter((notification) =>
        isRelated(notification.entityType, notification.entityId),
      )
      .map((notification) => notification.id),

    activityLogs: activityLogs
      .filter(
        (activity) =>
          activity.projectId === projectId ||
          isRelated(activity.entityType, activity.entityId),
      )
      .map((activity) => activity.id),

    comments: [...commentIds],

    tasks: [...taskIds],
  };
}

export function countProjectDependencies(plan: ProjectDeletionPlan): number {
  return CASCADE_RESOURCES.reduce(
    (total, resource) => total + plan[resource].length,
    0,
  );
}

export function isSameDeletionPlan(
  first: ProjectDeletionPlan,
  second: ProjectDeletionPlan,
): boolean {
  return CASCADE_RESOURCES.every((resource) => {
    const firstIds = [...first[resource]].sort();
    const secondIds = [...second[resource]].sort();

    return (
      firstIds.length === secondIds.length &&
      firstIds.every((id, index) => id === secondIds[index])
    );
  });
}
