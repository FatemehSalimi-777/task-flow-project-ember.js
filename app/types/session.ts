import type { User } from 'taskflow/types/entities';

export type SessionUser = Pick<User, 'id' | 'name' | 'email' | 'role'>;

export const SESSION_STORAGE_KEY = 'taskflow.session';

// Development only. Never use this for real authentication.
export const DEMO_PASSWORD = 'taskflow-demo';

export function isSessionUser(value: unknown): value is SessionUser {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return (
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'role' in value &&
    (value.role === 'admin' ||
      value.role === 'manager' ||
      value.role === 'member')
  );
}
