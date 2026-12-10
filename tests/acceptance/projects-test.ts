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

    assert.dom('[data-test-project-edit-name]').hasValue('Updated project');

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
});
