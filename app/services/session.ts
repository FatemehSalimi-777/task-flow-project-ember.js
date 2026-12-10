import Service, { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';

import type ApiService from 'taskflow/services/api';
import { canPerformProjectAction } from 'taskflow/utils/project-permissions';

import {
  DEMO_PASSWORD,
  SESSION_STORAGE_KEY,
  isSessionUser,
  type SessionUser,
} from 'taskflow/types/session';

export default class SessionService extends Service {
  @service declare api: ApiService;

  @tracked user: SessionUser | null = null;

  get isAuthenticated(): boolean {
    return this.user !== null;
  }

  get isAdmin(): boolean {
    return this.user?.role === 'admin';
  }

  get isManager(): boolean {
    return this.user?.role === 'manager';
  }

  canAccess(route: string): boolean {
    if (!this.user) {
      return false;
    }

    const section = route.split('.')[0];

    if (section === 'projects' || section === 'project-details') {
      return canPerformProjectAction(this.user.role, 'view');
    }

    if (section === 'settings' || section === 'ui-kit') {
      return this.isAdmin;
    }

    if (section === 'reports') {
      return this.isAdmin || this.isManager;
    }

    return true;
  }

  restore(): void {
    try {
      const stored = localStorage.getItem(SESSION_STORAGE_KEY);

      const parsed: unknown = stored ? JSON.parse(stored) : null;

      this.user = isSessionUser(parsed) ? parsed : null;
    } catch {
      this.user = null;
    }
  }

  async authenticate(email: string, password: string): Promise<boolean> {
    if (password !== DEMO_PASSWORD) {
      return false;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const users = await this.api.findAll('users', {
      email: normalizedEmail,
    });

    const user = users.find(
      (item) => item.active && item.email.toLowerCase() === normalizedEmail,
    );

    if (!user) {
      return false;
    }

    this.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.user));
    } catch {
      // Session remains available in memory.
    }

    return true;
  }

  invalidate(): void {
    this.user = null;

    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Storage may be unavailable.
    }
  }
}

declare module '@ember/service' {
  interface Registry {
    session: SessionService;
  }
}
