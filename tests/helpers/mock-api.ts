import Service from '@ember/service';

import type { EntityMap, ResourceName } from 'taskflow/types/entities';

const RECORDS: {
  [K in ResourceName]: EntityMap[K][];
} = {
  users: [
    {
      id: 'u-1',
      name: 'Sara Ahmadi',
      email: 'sara@example.com',
      role: 'admin',
      avatar: null,
      active: true,
    },
    {
      id: 'u-2',
      name: 'Ali Mohammadi',
      email: 'ali@example.com',
      role: 'manager',
      avatar: null,
      active: true,
    },
    {
      id: 'u-3',
      name: 'Maryam Rezaei',
      email: 'maryam@example.com',
      role: 'member',
      avatar: null,
      active: true,
    },
  ],

  teams: [],

  projects: [
    {
      id: 'p-1',
      name: 'TaskFlow Platform',
      description: 'Project management platform',
      status: 'active',
      priority: 'high',
      color: '#6366f1',
      ownerId: 'u-1',
      teamId: 'team-1',
      memberIds: ['u-1', 'u-2', 'u-3'],
      startDate: '2026-12-01',
      dueDate: '2027-02-28',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },
    {
      id: 'p-2',
      name: 'Website Redesign',
      description: 'Redesign company website',
      status: 'active',
      priority: 'medium',
      color: '#0ea5e9',
      ownerId: 'u-2',
      teamId: 'team-1',
      memberIds: ['u-2', 'u-3'],
      startDate: '2026-12-01',
      dueDate: '2027-01-31',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },
  ],

  tasks: [
    {
      id: 't-1',
      projectId: 'p-1',
      title: 'Configure application',
      description: 'Initialize Ember application',
      status: 'completed',
      priority: 'high',
      assigneeId: 'u-1',
      reporterId: 'u-1',
      tags: ['frontend', 'setup'],
      position: 1000,
      estimatedHours: 4,
      dueDate: '2000-01-01',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-05T09:00:00Z',
    },
    {
      id: 't-2',
      projectId: 'p-1',
      title: 'Implement authentication',
      description: 'Create login and session management',
      status: 'in-progress',
      priority: 'high',
      assigneeId: 'u-2',
      reporterId: 'u-1',
      tags: ['auth', 'frontend'],
      position: 1000,
      estimatedHours: 8,
      dueDate: '2000-01-01',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },
    {
      id: 't-3',
      projectId: 'p-1',
      title: 'Develop Kanban board',
      description: 'Implement task drag and drop',
      status: 'todo',
      priority: 'medium',
      assigneeId: 'u-3',
      reporterId: 'u-1',
      tags: ['kanban', 'ui'],
      position: 1000,
      estimatedHours: 12,
      dueDate: '2999-01-02',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },
    {
      id: 't-4',
      projectId: 'p-2',
      title: 'Design landing page',
      description: 'Create responsive landing page',
      status: 'review',
      priority: 'low',
      assigneeId: 'u-3',
      reporterId: 'u-2',
      tags: ['design'],
      position: 1000,
      estimatedHours: 6,
      dueDate: '2999-01-01',
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    },
  ],

  comments: [],

  notifications: [],

  activityLogs: [
    {
      id: 'a-1',
      userId: 'u-1',
      projectId: 'p-1',
      action: 'created',
      entityType: 'project',
      entityId: 'p-1',
      createdAt: '2026-12-01T09:00:00Z',
    },
  ],
};

export default class MockApiService extends Service {
  findAll<K extends ResourceName>(resource: K): Promise<EntityMap[K][]> {
    return Promise.resolve(RECORDS[resource]);
  }
}

export class FailingApiService extends Service {
  findAll<K extends ResourceName>(): Promise<EntityMap[K][]> {
    return Promise.reject(new Error('API unavailable'));
  }
}

export class EmptyApiService extends Service {
  findAll<K extends ResourceName>(): Promise<EntityMap[K][]> {
    return Promise.resolve([]);
  }
}
