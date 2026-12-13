import { module, test } from 'qunit';

import { visit, fillIn, select, click } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

import MockApiService, {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';
import type {
  CreatePayload,
  EntityMap,
  Project,
  ResourceName,
  UpdatePayload,
} from 'taskflow/types/entities';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';
import { MEMBER_USER } from 'taskflow/tests/helpers/mock-session';

import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

class ProjectCreationApi extends MockApiService {
  createdProjects: Project[] = [];

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const additions: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      projects: this.createdProjects,
      teams: [
        {
          id: 'team-1',
          name: 'Development',
          description: 'Development team',
          leaderId: 'u-1',
          memberIds: ['u-1', 'u-2', 'u-3'],
        },
      ],
    };

    const records = await super.findAll(resource);

    const additionalRecords = additions[resource] as EntityMap[K][];

    return [...records, ...(additionalRecords ?? [])];
  }

  createRecord(
    resource: ResourceName,
    payload: CreatePayload<'projects'>,
  ): Promise<Project> {
    if (resource !== 'projects') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    const project: Project = {
      ...payload,
      id: 'p-new',
    };

    this.createdProjects.push(project);

    return Promise.resolve(project);
  }
}

class FailingProjectCreationApi extends ProjectCreationApi {
  override createRecord(): Promise<Project> {
    return Promise.reject(new Error('Save failed'));
  }
}

class ProjectEditingApi extends MockApiService {
  lastPayload: UpdatePayload<'projects'> | null = null;

  async updateRecord(
    resource: ResourceName,
    id: string,
    payload: UpdatePayload<'projects'>,
  ): Promise<Project> {
    if (resource !== 'projects') {
      throw new Error('Unsupported resource');
    }

    const projects = await super.findAll('projects');

    const project = projects.find((item) => item.id === id);

    if (!project) {
      throw new Error('Project not found');
    }

    this.lastPayload = payload;

    return {
      ...project,
      ...payload,
    };
  }
}

class FailingProjectEditingApi extends ProjectEditingApi {
  override updateRecord(): Promise<Project> {
    return Promise.reject(new Error('Update failed'));
  }
}

class ProjectLifecycleApi extends MockApiService {
  private updated = new Map<string, Project>();
  private deleted = new Set<string>();

  private async getProjects(): Promise<Project[]> {
    const projects = await super.findAll('projects');

    const original = projects[0];

    if (!original) {
      return [];
    }

    const emptyProject: Project = {
      ...original,
      id: 'p-empty',
      name: 'Empty Project',
      status: 'archived',
    };

    return [...projects, emptyProject]
      .filter((project) => !this.deleted.has(project.id))
      .map((project) => this.updated.get(project.id) ?? project);
  }

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const overrides: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = resource === 'projects' ? { projects: await this.getProjects() } : {};

    return overrides[resource] ?? super.findAll(resource);
  }

  async findRecord(resource: ResourceName, id: string): Promise<Project> {
    if (resource !== 'projects') {
      throw new Error('Unsupported resource');
    }

    const projects = await this.getProjects();

    const project = projects.find((item) => item.id === id);

    if (!project) {
      throw new Error('Project not found');
    }

    return project;
  }

  async updateRecord(
    resource: ResourceName,
    id: string,
    payload: UpdatePayload<'projects'>,
  ): Promise<Project> {
    const current = await this.findRecord(resource, id);

    const project = {
      ...current,
      ...payload,
    };

    this.updated.set(id, project);

    return project;
  }

  deleteRecord(resource: ResourceName, id: string): Promise<void> {
    if (resource !== 'projects') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    this.deleted.add(id);

    return Promise.resolve();
  }
}

class FailingProjectLifecycleApi extends ProjectLifecycleApi {
  override deleteRecord(): Promise<void> {
    return Promise.reject(new Error('Delete failed'));
  }
}

async function fillProjectForm(): Promise<void> {
  await click('[data-test-new-project]');

  await fillIn('[data-test-new-project-name]', 'Mobile Application');

  await fillIn(
    '[data-test-new-project-description]',
    'Mobile development project',
  );

  await select('[data-test-new-project-team]', 'team-1');

  await select('[data-test-new-project-owner]', 'u-1');
}

class CascadeProjectApi extends ProjectLifecycleApi {
  private deletedDependencies = new Map<ResourceName, Set<string>>();

  override async findAll<K extends ResourceName>(
    resource: K,
  ): Promise<EntityMap[K][]> {
    const records = await super.findAll(resource);

    const additions: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      comments: [
        {
          id: 'cascade-c-1',
          taskId: 't-1',
          authorId: 'u-1',
          body: 'Project comment',
          createdAt: '2026-12-01T09:00:00Z',
          updatedAt: '2026-12-01T09:00:00Z',
        },
      ],

      notifications: [
        {
          id: 'cascade-n-1',
          userId: 'u-1',
          type: 'comment-added',
          entityType: 'comment',
          entityId: 'cascade-c-1',
          read: false,
          createdAt: '2026-12-01T09:00:00Z',
        },
        {
          id: 'cascade-n-2',
          userId: 'u-2',
          type: 'task-assigned',
          entityType: 'task',
          entityId: 't-4',
          read: false,
          createdAt: '2026-12-01T09:00:00Z',
        },
      ],
    };

    const additionalRecords = additions[resource] as EntityMap[K][];

    return [...records, ...(additionalRecords ?? [])].filter(
      (record) => !this.deletedDependencies.get(resource)?.has(record.id),
    );
  }

  override deleteRecord(resource: ResourceName, id: string): Promise<void> {
    if (resource === 'projects') {
      return super.deleteRecord(resource, id);
    }

    const deleted = new Set(this.deletedDependencies.get(resource));

    deleted.add(id);

    this.deletedDependencies.set(resource, deleted);

    return Promise.resolve();
  }
}

class FailingCascadeProjectApi extends CascadeProjectApi {
  override deleteRecord(resource: ResourceName, id: string): Promise<void> {
    if (resource === 'tasks') {
      return Promise.reject(new Error('Task deletion failed'));
    }

    return super.deleteRecord(resource, id);
  }
}

module('Acceptance | projects', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;
  let previousLocale: string | null;
  let previousLang: string;
  let previousDirection: string;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    previousLocale = localStorage.getItem(LOCALE_STORAGE_KEY);

    previousLang = document.documentElement.lang;
    previousDirection = document.documentElement.dir;

    localStorage.removeItem(LOCALE_STORAGE_KEY);
  });

  hooks.afterEach(function () {
    restoreSession();

    if (previousLocale === null) {
      localStorage.removeItem(LOCALE_STORAGE_KEY);
    } else {
      localStorage.setItem(LOCALE_STORAGE_KEY, previousLocale);
    }

    document.documentElement.lang = previousLang;
    document.documentElement.dir = previousDirection;
  });

  test('it displays projects from the API', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');
    assert.dom('[data-test-user-name]').hasText('Sara Ahmadi');

    assert.dom('[data-test-user-role]').hasText('Administrator');

    assert.dom('[data-test-page-title]').hasText('Projects');

    assert.dom('[data-test-project-card]').exists({ count: 2 });

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('TaskFlow Platform');

    assert.dom('[data-test-project-card="p-1"]').includesText('Sara Ahmadi');

    assert
      .dom('[data-test-project-card="p-1"] [data-test-project-progress-bar]')
      .hasAttribute('value', '33');
  });

  test('it searches projects by name', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await fillIn('[data-test-project-search]', 'website');

    assert.dom('[data-test-project-card]').exists({ count: 1 });

    assert.dom('[data-test-project-card="p-2"]').exists();

    assert.dom('[data-test-project-card="p-1"]').doesNotExist();
  });

  test('it filters projects by priority', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-project-priority-filter]', 'high');

    assert.dom('[data-test-project-card]').exists({ count: 1 });

    assert.dom('[data-test-project-card="p-1"]').exists();
  });

  test('it filters projects by status and resets filters', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-project-status-filter]', 'archived');

    assert.dom('[data-test-projects-empty]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();

    await click('[data-test-reset-project-filters]');

    assert.dom('[data-test-project-card]').exists({ count: 2 });
  });

  test('it handles empty API responses', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/projects');

    assert.dom('[data-test-projects-empty]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();

    assert.dom('[data-test-projects-error]').doesNotExist();
  });

  test('it handles API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/projects');

    assert.dom('[data-test-projects-error]').exists();

    assert.dom('[data-test-project-card]').doesNotExist();
  });

  test('it translates projects and filters into Persian', async function (assert) {
    this.owner.register('service:api', MockApiService);

    await visit('/projects');

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-page-title]').hasText('پروژه‌ها');

    assert
      .dom('[data-test-project-status-filter] option[value=""]')
      .hasText('همه وضعیت‌ها');

    assert.strictEqual(document.documentElement.dir, 'rtl');
  });
  test('it creates a project and refreshes the list', async function (assert) {
    this.owner.register('service:api', ProjectCreationApi);

    await visit('/projects');
    await fillProjectForm();

    await click('[data-test-create-project-submit]');

    assert.dom('[data-test-project-card]').exists({
      count: 3,
    });

    assert
      .dom('[data-test-project-card="p-new"]')
      .includesText('Mobile Application');

    assert.dom('[data-test-project-create-form]').doesNotExist();

    const api = this.owner.lookup('service:api');
    const projects = await api.findAll('projects');

    const created = projects.find((project) => project.id === 'p-new');

    assert.strictEqual(created?.ownerId, 'u-1');
    assert.strictEqual(created?.teamId, 'team-1');
    assert.strictEqual(created?.status, 'planning');
  });

  test('it validates the project name', async function (assert) {
    this.owner.register('service:api', ProjectCreationApi);

    await visit('/projects');

    await click('[data-test-new-project]');
    await click('[data-test-create-project-submit]');

    assert.dom('[data-test-project-create-error]').exists();

    assert.dom('[data-test-project-card]').exists({
      count: 2,
    });
  });

  test('it validates project dates', async function (assert) {
    this.owner.register('service:api', ProjectCreationApi);

    await visit('/projects');
    await fillProjectForm();

    await fillIn('[data-test-new-project-start-date]', '2027-02-01');

    await fillIn('[data-test-new-project-due-date]', '2027-01-01');

    await click('[data-test-create-project-submit]');

    assert
      .dom('[data-test-project-create-error]')
      .includesText('Due date cannot be earlier than start date.');

    assert.dom('[data-test-project-card]').exists({
      count: 2,
    });
  });

  test('it handles project creation errors', async function (assert) {
    this.owner.register('service:api', FailingProjectCreationApi);

    await visit('/projects');
    await fillProjectForm();

    await click('[data-test-create-project-submit]');

    assert
      .dom('[data-test-project-create-error]')
      .includesText('Unable to create the project.');

    assert.dom('[data-test-project-create-form]').exists();

    assert.dom('[data-test-new-project-name]').hasValue('Mobile Application');

    assert.dom('[data-test-project-card]').exists({
      count: 2,
    });
  });

  test('it prevents members from creating projects', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', ProjectCreationApi);

    await visit('/projects');

    assert.dom('[data-test-new-project]').doesNotExist();

    assert.dom('[data-test-project-card]').exists({
      count: 2,
    });

    assert.dom('[data-test-user-name]').hasText(MEMBER_USER.name);

    assert.dom('[data-test-user-role]').hasText('Member');
  });
  test('it opens the edit form with existing project values', async function (assert) {
    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');
    await click('[data-test-edit-project="p-1"]');

    assert.dom('[data-test-project-edit-form]').exists();

    assert.dom('[data-test-edit-project-name]').hasValue('TaskFlow Platform');

    assert.dom('[data-test-edit-project-status]').hasValue('active');

    assert.dom('[data-test-edit-project-priority]').hasValue('high');

    await fillIn('[data-test-edit-project-name]', 'Unsaved project name');

    await click('[data-test-cancel-project-edit]');

    assert.dom('[data-test-project-edit-form]').doesNotExist();

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('TaskFlow Platform');
  });

  test('it updates a project and preserves search filters', async function (assert) {
    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');

    await fillIn('[data-test-project-search]', 'TaskFlow');

    await click('[data-test-edit-project="p-1"]');

    await fillIn('[data-test-edit-project-name]', 'TaskFlow Updated');

    await select('[data-test-edit-project-priority]', 'urgent');

    await click('[data-test-edit-project-submit]');

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('TaskFlow Updated');

    assert.dom('[data-test-project-card="p-1"]').includesText('Urgent');

    assert.dom('[data-test-project-search]').hasValue('TaskFlow');

    assert.dom('[data-test-project-card]').exists({ count: 1 });

    assert.dom('[data-test-project-edit-success]').exists();

    const api = this.owner.lookup(
      'service:api',
    ) as unknown as ProjectEditingApi;

    assert.strictEqual(api.lastPayload?.name, 'TaskFlow Updated');

    assert.false('ownerId' in (api.lastPayload ?? {}));

    assert.false('teamId' in (api.lastPayload ?? {}));

    assert.false('memberIds' in (api.lastPayload ?? {}));

    assert.false('createdAt' in (api.lastPayload ?? {}));
  });

  test('it validates the edited project name', async function (assert) {
    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');
    await click('[data-test-edit-project="p-1"]');

    await fillIn('[data-test-edit-project-name]', '');

    await click('[data-test-edit-project-submit]');

    assert.dom('[data-test-project-edit-error]').exists();

    assert.dom('[data-test-project-edit-form]').exists();
  });

  test('it validates edited project dates', async function (assert) {
    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');
    await click('[data-test-edit-project="p-1"]');

    await fillIn('[data-test-edit-project-start-date]', '2027-02-01');

    await fillIn('[data-test-edit-project-due-date]', '2027-01-01');

    await click('[data-test-edit-project-submit]');

    assert
      .dom('[data-test-project-edit-error]')
      .includesText('Due date cannot be earlier than start date.');
  });

  test('it handles project update errors', async function (assert) {
    this.owner.register('service:api', FailingProjectEditingApi);

    await visit('/projects');
    await click('[data-test-edit-project="p-1"]');

    await fillIn('[data-test-edit-project-name]', 'Updated project');

    await click('[data-test-edit-project-submit]');

    assert
      .dom('[data-test-project-edit-error]')
      .includesText('Unable to update the project.');

    assert.dom('[data-test-edit-project-name]').hasValue('Updated project');

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('TaskFlow Platform');
  });

  test('it prevents members from editing projects', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');

    assert.dom('[data-test-edit-project]').doesNotExist();

    assert.dom('[data-test-project-card]').exists({ count: 2 });
  });
  test('it archives a project and preserves search filters', async function (assert) {
    this.owner.register('service:api', ProjectLifecycleApi);

    await visit('/projects');

    await fillIn('[data-test-project-search]', 'TaskFlow');

    await click('[data-test-archive-project="p-1"]');

    assert.dom('[data-test-project-lifecycle]').exists();

    await click('[data-test-project-lifecycle-confirm]');

    assert
      .dom('[data-test-project-card="p-1"] [data-test-project-status]')
      .hasText('Archived');

    assert.dom('[data-test-project-search]').hasValue('TaskFlow');

    assert.dom('[data-test-restore-project="p-1"]').exists();

    assert.dom('[data-test-project-lifecycle-success]').exists();
  });

  test('it restores an archived project', async function (assert) {
    this.owner.register('service:api', ProjectLifecycleApi);

    await visit('/projects');

    await click('[data-test-restore-project="p-empty"]');

    await click('[data-test-project-lifecycle-confirm]');

    assert
      .dom('[data-test-project-card="p-empty"] [data-test-project-status]')
      .hasText('Active');

    assert.dom('[data-test-archive-project="p-empty"]').exists();

    assert.dom('[data-test-delete-project="p-empty"]').doesNotExist();
  });

  test('it deletes an empty archived project after confirmation', async function (assert) {
    this.owner.register('service:api', ProjectLifecycleApi);

    await visit('/projects');

    await click('[data-test-delete-project="p-empty"]');

    await click('[data-test-project-lifecycle-cancel]');

    assert.dom('[data-test-project-card="p-empty"]').exists();

    await click('[data-test-delete-project="p-empty"]');

    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-cascade-preview]').exists();

    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-card="p-empty"]').doesNotExist();

    assert.dom('[data-test-project-card]').exists({
      count: 2,
    });

    const api = this.owner.lookup('service:api');
    const projects = await api.findAll('projects');

    assert.false(projects.some((project) => project.id === 'p-empty'));
  });

  test('it deletes a project and its related records', async function (assert) {
    this.owner.register('service:api', CascadeProjectApi);

    await visit('/projects');

    await click('[data-test-archive-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    await click('[data-test-delete-project="p-1"]');

    // Preview without deleting records.
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-cascade-preview]').exists();

    assert.dom('[data-test-project-card="p-1"]').exists();

    const api = this.owner.lookup('service:api');

    const originalTasks = await api.findAll('tasks');

    assert.strictEqual(
      originalTasks.filter((task) => task.projectId === 'p-1').length,
      3,
    );

    // Permanent deletion.
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-card="p-1"]').doesNotExist();

    assert.dom('[data-test-project-card="p-2"]').exists();

    const [projects, tasks, comments, logs, notifications, users] =
      await Promise.all([
        api.findAll('projects'),
        api.findAll('tasks'),
        api.findAll('comments'),
        api.findAll('activityLogs'),
        api.findAll('notifications'),
        api.findAll('users'),
      ]);

    assert.false(projects.some((project) => project.id === 'p-1'));

    assert.false(tasks.some((task) => task.projectId === 'p-1'));

    assert.false(comments.some((comment) => comment.taskId === 't-1'));

    assert.false(logs.some((log) => log.projectId === 'p-1'));

    assert.false(
      notifications.some((notification) => notification.id === 'cascade-n-1'),
    );

    // Unrelated records remain unchanged.
    assert.true(tasks.some((task) => task.id === 't-4'));

    assert.true(
      notifications.some((notification) => notification.id === 'cascade-n-2'),
    );

    assert.strictEqual(users.length, 3);
  });

  test('it handles project deletion errors', async function (assert) {
    this.owner.register('service:api', FailingProjectLifecycleApi);

    await visit('/projects');

    await click('[data-test-delete-project="p-empty"]');

    await click('[data-test-project-lifecycle-confirm]');

    // First confirmation: preview.
    assert.dom('[data-test-cascade-preview]').exists();

    // Second confirmation: execute deletion.
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-lifecycle-error]').exists();

    assert.dom('[data-test-project-card="p-empty"]').exists();
  });

  test('it prevents members from managing project lifecycle', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    this.owner.register('service:api', ProjectLifecycleApi);

    await visit('/projects');

    assert.dom('[data-test-archive-project]').doesNotExist();
    assert.dom('[data-test-restore-project]').doesNotExist();
    assert.dom('[data-test-delete-project]').doesNotExist();

    assert.dom('[data-test-project-card]').exists({
      count: 3,
    });
  });

  test('it allows managers to archive and restore but not delete projects', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', ProjectLifecycleApi);

    await visit('/projects');

    assert.dom('[data-test-archive-project]').exists();
    assert.dom('[data-test-restore-project]').exists();
    assert.dom('[data-test-delete-project]').doesNotExist();
  });
  test('it allows managers to create projects', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', ProjectCreationApi);

    await visit('/projects');

    assert.dom('[data-test-new-project]').exists();

    await fillProjectForm();

    await click('[data-test-create-project-submit]');

    assert
      .dom('[data-test-project-card="p-new"]')
      .includesText('Mobile Application');
  });

  test('it allows managers to edit projects', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    this.owner.register('service:api', ProjectEditingApi);

    await visit('/projects');

    await click('[data-test-edit-project="p-1"]');

    await fillIn('[data-test-edit-project-name]', 'Manager Updated Project');

    await click('[data-test-edit-project-submit]');

    assert
      .dom('[data-test-project-card="p-1"]')
      .includesText('Manager Updated Project');
  });
  test('it stops cascade deletion when a dependent deletion fails', async function (assert) {
    this.owner.register('service:api', FailingCascadeProjectApi);

    await visit('/projects');

    await click('[data-test-archive-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    await click('[data-test-delete-project="p-1"]');

    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-cascade-preview]').exists();

    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-lifecycle-error]').exists();

    assert.dom('[data-test-project-card="p-1"]').exists();

    const api = this.owner.lookup('service:api');
    const projects = await api.findAll('projects');

    assert.true(projects.some((project) => project.id === 'p-1'));
  });
  test('it cancels cascade deletion after reviewing dependencies', async function (assert) {
    this.owner.register('service:api', CascadeProjectApi);

    await visit('/projects');

    await click('[data-test-archive-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    await click('[data-test-delete-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-cascade-preview]').exists();

    assert.dom('[data-test-cascade-total]').hasText('7');

    await click('[data-test-project-lifecycle-cancel]');

    assert.dom('[data-test-project-lifecycle]').doesNotExist();

    assert.dom('[data-test-project-card="p-1"]').exists();

    const api = this.owner.lookup('service:api');

    const [projects, tasks, comments, logs, notifications] = await Promise.all([
      api.findAll('projects'),
      api.findAll('tasks'),
      api.findAll('comments'),
      api.findAll('activityLogs'),
      api.findAll('notifications'),
    ]);

    assert.true(projects.some((project) => project.id === 'p-1'));

    assert.strictEqual(
      tasks.filter((task) => task.projectId === 'p-1').length,
      3,
    );

    assert.true(comments.some((comment) => comment.id === 'cascade-c-1'));

    assert.true(logs.some((log) => log.id === 'a-1'));

    assert.true(
      notifications.some((notification) => notification.id === 'cascade-n-1'),
    );
  });
  test('it requires confirmation again when cascade dependencies change', async function (assert) {
    this.owner.register('service:api', CascadeProjectApi);

    await visit('/projects');

    await click('[data-test-archive-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    await click('[data-test-delete-project="p-1"]');
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-cascade-total]').hasText('7');

    const api = this.owner.lookup('service:api');

    // Simulate an external change to related records.
    await api.deleteRecord('notifications', 'cascade-n-1');

    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-card="p-1"]').exists();

    assert
      .dom('[data-test-project-lifecycle-error]')
      .includesText('Related records have changed.');

    assert.dom('[data-test-cascade-total]').hasText('6');

    const tasks = await api.findAll('tasks');

    assert.strictEqual(
      tasks.filter((task) => task.projectId === 'p-1').length,
      3,
    );

    // Confirm the updated deletion plan.
    await click('[data-test-project-lifecycle-confirm]');

    assert.dom('[data-test-project-card="p-1"]').doesNotExist();

    assert.dom('[data-test-project-card="p-2"]').exists();
  });
});
