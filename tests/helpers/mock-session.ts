import { SESSION_STORAGE_KEY, type SessionUser } from 'taskflow/types/session';

export const ADMIN_USER: SessionUser = {
  id: 'u-1',
  name: 'Sara Ahmadi',
  email: 'sara@example.com',
  role: 'admin',
};

export const MEMBER_USER: SessionUser = {
  id: 'u-3',
  name: 'Maryam Rezaei',
  email: 'maryam@example.com',
  role: 'member',
};

export function isolateSession(user: SessionUser | null = null): () => void {
  const previous = localStorage.getItem(SESSION_STORAGE_KEY);

  if (user) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  return () => {
    if (previous === null) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, previous);
    }
  };
}
