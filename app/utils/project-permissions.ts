import type { UserRole, ProjectStatus } from 'taskflow/types/entities';

import type { ProjectLifecycleAction } from 'taskflow/types/projects';

export type ProjectAction = 'view' | 'create' | 'edit' | ProjectLifecycleAction;

const PROJECT_PERMISSIONS: Record<UserRole, readonly ProjectAction[]> = {
  admin: ['view', 'create', 'edit', 'archive', 'restore', 'delete'],

  manager: ['view', 'create', 'edit', 'archive', 'restore'],

  member: ['view'],
};

export function canPerformProjectAction(
  role: UserRole | null | undefined,
  operation: ProjectAction,
): boolean {
  if (!role) {
    return false;
  }

  return PROJECT_PERMISSIONS[role].includes(operation);
}

export function isProjectLifecycleStatusAllowed(
  status: ProjectStatus,
  operation: ProjectLifecycleAction,
): boolean {
  if (operation === 'archive') {
    return status !== 'archived';
  }

  return status === 'archived';
}
