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
});
