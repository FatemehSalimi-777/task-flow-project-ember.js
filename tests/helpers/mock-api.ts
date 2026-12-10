import Service from '@ember/service';
import type { ResourceName } from 'taskflow/types/entities';

const RECORDS = {
  projects: [
    { id: 'p-1', name: 'TaskFlow Platform' },
    { id: 'p-2', name: 'Website Redesign' },
  ],

  tasks: [
    {
      id: 't-1',
      projectId: 'p-1',
      status: 'completed',
      dueDate: '2000-01-01',
    },
    {
      id: 't-2',
      projectId: 'p-1',
      status: 'in-progress',
      dueDate: '2000-01-01',
    },
    {
      id: 't-3',
      projectId: 'p-1',
      status: 'todo',
      dueDate: null,
    },
    {
      id: 't-4',
      projectId: 'p-2',
      status: 'review',
      dueDate: null,
    },
  ],

  users: [
    { id: 'u-1', active: true },
    { id: 'u-2', active: true },
    { id: 'u-3', active: true },
  ],

  teams: [],
  comments: [],
  notifications: [],
  activityLogs: [],
};

export default class MockApiService extends Service {
  findAll(resource: ResourceName) {
    return Promise.resolve(RECORDS[resource]);
  }
}

export class FailingApiService extends Service {
  findAll() {
    return Promise.reject(new Error('API unavailable'));
  }
}

export class EmptyApiService extends Service {
  findAll() {
    return Promise.resolve([]);
  }
}
