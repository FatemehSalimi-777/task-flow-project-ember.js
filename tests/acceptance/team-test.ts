import Service from '@ember/service';
import { module, test } from 'qunit';
import {
  visit,
  fillIn,
  select,
  click,
  findAll,
  currentURL,
} from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';
import { ApiError } from 'taskflow/services/api';

import {
  ADMIN_USER,
  MEMBER_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import {
  EmptyApiService,
  FailingApiService,
} from 'taskflow/tests/helpers/mock-api';

import type {
  EntityMap,
  ResourceName,
  Team,
  User,
  Project,
  CreatePayload,
  UpdatePayload,
} from 'taskflow/types/entities';

import { SESSION_STORAGE_KEY } from 'taskflow/types/session';

const TEAM: Team = {
  id: 'team-1',
  name: 'Development',
  description: 'Software development team',
  leaderId: 'u-1',
  memberIds: ['u-1', 'u-2', 'u-3'],
};

const USERS: User[] = [
  {
    ...ADMIN_USER,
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
    ...MEMBER_USER,
    avatar: null,
    active: true,
  },
];

const PROJECT: Project = {
  id: 'p-1',
  name: 'TaskFlow Platform',
  description: '',
  status: 'active',
  priority: 'high',
  color: '#6366f1',
  ownerId: 'u-1',
  teamId: 'team-1',
  memberIds: ['u-1', 'u-2', 'u-3'],
  startDate: null,
  dueDate: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

class TeamFoundationApi extends Service {
  protected teams: Team[] = [TEAM];
  protected users: User[] = USERS;

  protected get projects(): Project[] {
    return [
      PROJECT,
      {
        ...PROJECT,
        id: 'p-2',
        name: 'Website Redesign',
      },
    ];
  }

  findAll<K extends ResourceName>(resource: K): Promise<EntityMap[K][]> {
    const records: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      teams: this.teams,
      users: this.users,
      projects: this.projects,
    };

    const result: EntityMap[K][] = records[resource] ?? [];

    return Promise.resolve(result);
  }
}

class IncompleteTeamApi extends TeamFoundationApi {
  protected override teams: Team[] = [
    {
      ...TEAM,
      leaderId: 'missing-leader',
      memberIds: ['u-1', 'u-1', 'missing-member'],
    },
  ];
}

class EmptyTeamRelationsApi extends TeamFoundationApi {
  protected override users: User[] = [];

  protected override get projects(): Project[] {
    return [];
  }
}

class InactiveTeamMemberApi extends TeamFoundationApi {
  protected override users: User[] = USERS.map((user) =>
    user.id === 'u-2' ? { ...user, active: false } : user,
  );
}

class MultipleTeamsApi extends TeamFoundationApi {
  protected override teams: Team[] = [
    TEAM,
    {
      ...TEAM,
      id: 'team-2',
      name: 'Operations',
      description: 'Infrastructure and support',
      leaderId: 'u-2',
      memberIds: ['u-2'],
    },
  ];
}

class TeamCreateApi extends TeamFoundationApi {
  createdPayload: CreatePayload<'teams'> | null = null;

  createRecord(
    resource: ResourceName,
    payload: CreatePayload<'teams'>,
  ): Promise<Team> {
    if (resource !== 'teams') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    this.createdPayload = payload;

    const team: Team = {
      id: 'team-created-1',
      ...payload,
    };

    this.teams = [...this.teams, team];

    return Promise.resolve(team);
  }
  deactivateUser(userId: string): void {
    this.users = this.users.map((user) =>
      user.id === userId ? { ...user, active: false } : user,
    );
  }
}

class TeamEditApi extends TeamFoundationApi {
  updatedPayload: UpdatePayload<'teams'> | null = null;

  updateRecord(
    resource: ResourceName,
    id: string,
    payload: UpdatePayload<'teams'>,
  ): Promise<Team> {
    if (resource !== 'teams') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    const current = this.teams.find((team) => team.id === id);

    if (!current) {
      return Promise.reject(new Error('Team not found'));
    }

    this.updatedPayload = payload;

    const updated: Team = {
      ...current,
      ...payload,
    };

    this.teams = this.teams.map((team) => (team.id === id ? updated : team));

    return Promise.resolve(updated);
  }
}

class FailingTeamEditApi extends TeamFoundationApi {
  updateRecord(): Promise<Team> {
    return Promise.reject(new Error('API unavailable'));
  }
}

class EmptyTeamCreateApi extends TeamCreateApi {
  protected override teams: Team[] = [];
}

class FailingTeamCreateApi extends TeamFoundationApi {
  createRecord(): Promise<Team> {
    return Promise.reject(new Error('API unavailable'));
  }
}

class MultipleTeamEditApi extends TeamEditApi {
  protected override teams: Team[] = [
    TEAM,
    {
      ...TEAM,
      id: 'team-2',
      name: 'Operations',
      description: 'Infrastructure and support',
      leaderId: 'u-2',
      memberIds: ['u-2'],
    },
  ];
}

class TeamDeleteApi extends MultipleTeamsApi {
  deleteCalls: {
    resource: ResourceName;
    id: string;
  }[] = [];

  deleteError: Error | null = null;

  linkArchivedProject = false;

  protected override get projects(): Project[] {
    const projects = super.projects;

    if (!this.linkArchivedProject) {
      return projects;
    }

    return [
      ...projects,
      {
        ...PROJECT,
        id: 'p-late',
        teamId: 'team-2',
        status: 'archived',
      },
    ];
  }

  deleteRecord(resource: ResourceName, id: string): Promise<void> {
    this.deleteCalls.push({ resource, id });

    if (resource !== 'teams') {
      return Promise.reject(new Error('Unsupported resource'));
    }

    if (this.deleteError) {
      return Promise.reject(this.deleteError);
    }

    this.teams = this.teams.filter((team) => team.id !== id);

    return Promise.resolve();
  }
}

module('Acceptance | team', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    this.owner.register('service:api', TeamFoundationApi);
  });

  hooks.afterEach(function () {
    restoreSession();
  });

  test('it displays teams and their resolved relations', async function (assert) {
    await visit('/team');

    assert.dom('[data-test-team-list]').exists();

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-card="team-1"]').exists();

    assert.dom('[data-test-team-name]').hasText('Development');

    assert.dom('[data-test-team-leader]').hasText('Sara Ahmadi');

    assert.dom('[data-test-team-member-count]').hasText('3 members');

    assert.dom('[data-test-team-project-count]').hasText('2 projects');

    assert.dom('[data-test-team-error]').doesNotExist();
  });

  test('it displays an empty state when no teams exist', async function (assert) {
    this.owner.register('service:api', EmptyApiService);

    await visit('/team');

    assert.dom('[data-test-team-empty]').exists();

    assert.dom('[data-test-team-card]').doesNotExist();

    assert.dom('[data-test-team-error]').doesNotExist();
  });

  test('it handles team API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/team');

    assert.dom('[data-test-team-error]').exists();

    assert.dom('[data-test-team-list]').doesNotExist();

    assert.dom('[data-test-team-empty]').doesNotExist();
  });

  test('it allows members to view teams', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/team');

    assert.dom('[data-test-team-list]').exists();

    assert.dom('[data-test-team-card="team-1"]').exists();
  });

  test('it handles missing relations and duplicate member IDs', async function (assert) {
    this.owner.register('service:api', IncompleteTeamApi);

    await visit('/team');

    assert.dom('[data-test-team-card="team-1"]').exists();

    assert
      .dom('[data-test-team-leader]')
      .hasText(/Unknown leader|سرپرست نامشخص/);

    assert.dom('[data-test-team-member-count]').hasText('1 member');

    assert.dom('[data-test-team-missing-members]').hasText(/\S/);

    assert.dom('[data-test-team-error]').doesNotExist();
  });
  test('it searches teams by name, description and related entities', async function (assert) {
    this.owner.register('service:api', MultipleTeamEditApi);

    await visit('/team');

    assert.dom('[data-test-team-card]').exists({ count: 2 });

    await fillIn('[data-test-team-search]', '  DEVELOPMENT  ');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-card="team-1"]').exists();

    await fillIn('[data-test-team-search]', 'Infrastructure');

    assert.dom('[data-test-team-card="team-2"]').exists();

    assert.dom('[data-test-team-card="team-1"]').doesNotExist();

    await fillIn('[data-test-team-search]', 'Sara Ahmadi');

    assert.dom('[data-test-team-card="team-1"]').exists();

    await fillIn('[data-test-team-search]', 'Maryam Rezaei');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-card="team-1"]').exists();

    await fillIn('[data-test-team-search]', 'Website Redesign');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-card="team-1"]').exists();
  });
  test('it combines search and leader filters and resets them', async function (assert) {
    this.owner.register('service:api', MultipleTeamsApi);

    await visit('/team');

    await select('[data-test-team-leader-filter]', 'u-2');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-card="team-2"]').exists();

    await fillIn('[data-test-team-search]', 'Development');

    assert.dom('[data-test-team-no-results]').exists();

    assert.dom('[data-test-team-card]').doesNotExist();

    assert.dom('[data-test-team-empty]').doesNotExist();

    await click('[data-test-reset-team-filters]');

    assert.dom('[data-test-team-search]').hasValue('');

    assert.dom('[data-test-team-leader-filter]').hasValue('');

    assert.dom('[data-test-team-sort]').hasValue('name-asc');

    assert.dom('[data-test-team-card]').exists({ count: 2 });

    assert.dom('[data-test-team-no-results]').doesNotExist();
  });
  test('it sorts teams by name, member count and project count', async function (assert) {
    this.owner.register('service:api', MultipleTeamsApi);

    await visit('/team');

    const getTeamIds = () =>
      findAll('[data-test-team-card]').map((element) =>
        element.getAttribute('data-test-team-card'),
      );

    assert.deepEqual(getTeamIds(), ['team-1', 'team-2']);

    await select('[data-test-team-sort]', 'name-desc');

    assert.deepEqual(getTeamIds(), ['team-2', 'team-1']);

    await select('[data-test-team-sort]', 'members-desc');

    assert.deepEqual(getTeamIds(), ['team-1', 'team-2']);

    await select('[data-test-team-sort]', 'projects-desc');

    assert.deepEqual(getTeamIds(), ['team-1', 'team-2']);

    await click('[data-test-reset-team-filters]');

    assert.dom('[data-test-team-sort]').hasValue('name-asc');
  });
  test('it displays resolved team members in team cards', async function (assert) {
    this.owner.register('service:api', MultipleTeamsApi);

    await visit('/team');

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-member]')
      .exists({ count: 3 });

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-member="u-1"]')
      .hasText('Sara Ahmadi');

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-member="u-3"]')
      .hasText('Maryam Rezaei');

    assert
      .dom('[data-test-team-card="team-2"] [data-test-team-member]')
      .exists({ count: 1 });

    assert
      .dom('[data-test-team-card="team-2"] [data-test-team-member="u-2"]')
      .hasText('Ali Mohammadi');

    assert.dom('[data-test-team-more-members]').doesNotExist();
  });
  test('admin can create a team and see it immediately', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');

    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'Quality Assurance');

    await fillIn('[data-test-new-team-description]', 'Software testing team');

    await select('[data-test-new-team-leader]', 'u-2');

    await click('[data-test-team-member-option="u-3"]');

    await click('[data-test-create-team-submit]');

    assert.dom('[data-test-team-create-success]').exists();

    assert.dom('[data-test-team-create-form]').doesNotExist();

    assert.dom('[data-test-team-card="team-created-1"]').exists();

    assert
      .dom('[data-test-team-card="team-created-1"] [data-test-team-name]')
      .hasText('Quality Assurance');

    const api = this.owner.lookup('service:api') as unknown as TeamCreateApi;

    assert.deepEqual(
      api.createdPayload,
      {
        name: 'Quality Assurance',
        description: 'Software testing team',
        leaderId: 'u-2',
        memberIds: ['u-2', 'u-3'],
      },
      'The API receives the correct team payload',
    );
  });
  test('it prevents creating a team with a duplicate name', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');

    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', '  DEVELOPMENT  ');

    await select('[data-test-new-team-leader]', 'u-1');

    await click('[data-test-create-team-submit]');

    assert.dom('[data-test-team-create-error]').hasText(/already exists/i);

    const api = this.owner.lookup('service:api') as unknown as TeamCreateApi;

    assert.strictEqual(
      api.createdPayload,
      null,
      'No API creation request should be made',
    );
  });
  test('members cannot access team creation', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/team');

    assert.dom('[data-test-new-team]').doesNotExist();

    assert.dom('[data-test-team-create-form]').doesNotExist();

    assert.dom('[data-test-team-card="team-1"]').exists();
  });
  test('it displays an error when team creation fails', async function (assert) {
    this.owner.register('service:api', FailingTeamCreateApi);

    await visit('/team');

    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'Quality Assurance');

    await select('[data-test-new-team-leader]', 'u-1');

    await click('[data-test-create-team-submit]');

    assert.dom('[data-test-team-create-error]').exists();

    assert.dom('[data-test-team-create-success]').doesNotExist();

    assert.dom('[data-test-team-create-form]').exists();
    assert.dom('[data-test-new-team-name]').hasValue('Quality Assurance');

    assert.dom('[data-test-new-team-leader]').hasValue('u-1');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-create-team-submit]').isNotDisabled();
  });
  test('it validates required team fields', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');
    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', '   ');
    await click('[data-test-create-team-submit]');

    assert
      .dom('[data-test-team-create-error]')
      .hasText('Enter a team name between 2 and 80 characters.');

    await fillIn('[data-test-new-team-name]', 'Design Team');
    await click('[data-test-create-team-submit]');

    assert
      .dom('[data-test-team-create-error]')
      .hasText('Select an active team leader.');

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    assert.dom('[data-test-team-create-form]').exists();
  });
  test('it replaces the automatic leader membership when the leader changes', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');
    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'Design Team');

    await select('[data-test-new-team-leader]', 'u-1');

    assert.dom('[data-test-team-member-option="u-1"]').isChecked();

    assert.dom('[data-test-team-member-option="u-1"]').isDisabled();

    await click('[data-test-team-member-option="u-3"]');

    await select('[data-test-new-team-leader]', 'u-2');

    assert.dom('[data-test-team-member-option="u-1"]').isNotChecked();

    assert.dom('[data-test-team-member-option="u-1"]').isNotDisabled();

    assert.dom('[data-test-team-member-option="u-2"]').isChecked();

    assert.dom('[data-test-team-member-option="u-3"]').isChecked();

    await click('[data-test-create-team-submit]');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof TeamCreateApi)) {
      throw new Error('Unexpected API service');
    }

    assert.deepEqual(api.createdPayload?.memberIds, ['u-2', 'u-3']);

    assert.dom('[data-test-team-create-success]').exists();
  });
  test('it cancels team creation and resets the draft', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');
    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'Temporary Team');

    await select('[data-test-new-team-leader]', 'u-2');

    await click('[data-test-team-member-option="u-3"]');

    await click('[data-test-cancel-team-create]');

    assert.dom('[data-test-team-create-form]').doesNotExist();

    assert.dom('[data-test-team-card]').exists({ count: 1 });

    await click('[data-test-new-team]');

    assert.dom('[data-test-new-team-name]').hasValue('');

    assert.dom('[data-test-new-team-leader]').hasValue('');

    assert.dom('[data-test-team-member-option="u-3"]').isNotChecked();

    assert.dom('[data-test-team-create-error]').doesNotExist();

    const api = this.owner.lookup('service:api');

    if (!(api instanceof TeamCreateApi)) {
      throw new Error('Unexpected API service');
    }

    assert.strictEqual(api.createdPayload, null);
  });
  test('managers cannot create teams', async function (assert) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    await visit('/team');

    assert.dom('[data-test-team-list]').exists();

    assert.dom('[data-test-new-team]').doesNotExist();

    assert.dom('[data-test-team-create-form]').doesNotExist();
  });
  test('it creates the first team and handles empty search results', async function (assert) {
    this.owner.register('service:api', EmptyTeamCreateApi);

    await visit('/team');

    assert.dom('[data-test-team-empty]').exists();

    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'First Team');

    await select('[data-test-new-team-leader]', 'u-1');

    await click('[data-test-create-team-submit]');

    assert.dom('[data-test-team-empty]').doesNotExist();

    assert.dom('[data-test-team-card="team-created-1"]').exists();

    await fillIn('[data-test-team-search]', 'Unknown Team');

    assert.dom('[data-test-team-no-results]').exists();

    assert.dom('[data-test-team-empty]').doesNotExist();

    await click('[data-test-reset-team-filters]');

    assert.dom('[data-test-team-card]').exists({ count: 1 });
  });
  test('it prevents creation when a selected member becomes inactive', async function (assert) {
    this.owner.register('service:api', TeamCreateApi);

    await visit('/team');

    await click('[data-test-new-team]');

    await fillIn('[data-test-new-team-name]', 'Design Team');

    await select('[data-test-new-team-leader]', 'u-2');

    await click('[data-test-team-member-option="u-3"]');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof TeamCreateApi)) {
      throw new Error('Unexpected API service');
    }

    api.deactivateUser('u-3');

    await click('[data-test-create-team-submit]');

    assert
      .dom('[data-test-team-create-error]')
      .hasText('One or more selected members are no longer active.');

    assert.dom('[data-test-team-create-form]').exists();

    assert.dom('[data-test-new-team-name]').hasValue('Design Team');

    assert.strictEqual(api.createdPayload, null);

    assert.dom('[data-test-team-card]').exists({ count: 1 });
  });
  test('admin can edit a team and see the changes immediately', async function (assert) {
    this.owner.register('service:api', TeamEditApi);

    await visit('/team');

    await click('[data-test-edit-team="team-1"]');

    await fillIn('[data-test-edit-team-name]', 'Product Engineering');

    await select('[data-test-edit-team-leader]', 'u-2');

    await click('[data-test-edit-team-member="u-3"]');

    await click('[data-test-edit-team-submit]');

    assert.dom('[data-test-team-edit-success]').exists();

    assert.dom('[data-test-team-edit-form]').doesNotExist();

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-name]')
      .hasText('Product Engineering');

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-leader]')
      .hasText('Ali Mohammadi');

    const api = this.owner.lookup('service:api');

    if (!(api instanceof TeamEditApi)) {
      throw new Error('Unexpected API service');
    }

    assert.deepEqual(api.updatedPayload, {
      name: 'Product Engineering',
      description: 'Software development team',
      leaderId: 'u-2',
      memberIds: ['u-1', 'u-2'],
    });
  });
  test('it prevents editing a team with another teams name', async function (assert) {
    this.owner.register('service:api', MultipleTeamsApi);

    await visit('/team');

    await click('[data-test-edit-team="team-1"]');

    await fillIn('[data-test-edit-team-name]', 'Operations');

    await click('[data-test-edit-team-submit]');

    assert.dom('[data-test-team-edit-error]').exists();

    assert.dom('[data-test-team-edit-form]').exists();

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-name]')
      .hasText('Development');
  });
  test('members cannot access team editing', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/team');

    assert.dom('[data-test-edit-team="team-1"]').doesNotExist();

    assert.dom('[data-test-team-edit-form]').doesNotExist();

    assert.dom('[data-test-team-card="team-1"]').exists();
  });
  test('it preserves the edit form when team update fails', async function (assert) {
    this.owner.register('service:api', FailingTeamEditApi);

    await visit('/team');

    await click('[data-test-edit-team="team-1"]');

    await fillIn('[data-test-edit-team-name]', 'Updated Development');

    await click('[data-test-edit-team-submit]');

    assert.dom('[data-test-team-edit-error]').exists();

    assert.dom('[data-test-team-edit-form]').exists();

    assert.dom('[data-test-edit-team-name]').hasValue('Updated Development');

    assert
      .dom('[data-test-team-card="team-1"] [data-test-team-name]')
      .hasText('Development');
  });
  test('admin can delete a team and preserve active filters', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    await fillIn('[data-test-team-search]', 'Operations');
    await select('[data-test-team-sort]', 'name-desc');

    await click('[data-test-delete-team="team-2"]');

    assert.dom('[data-test-team-delete-form]').exists();

    assert.deepEqual(api.deleteCalls, []);

    await click('[data-test-team-delete-confirm]');

    assert.dom('[data-test-team-delete-form]').doesNotExist();

    assert.dom('[data-test-team-delete-success]').exists();

    assert.dom('[data-test-team-card="team-2"]').doesNotExist();

    assert.dom('[data-test-team-search]').hasValue('Operations');

    assert.dom('[data-test-team-sort]').hasValue('name-desc');

    assert.dom('[data-test-team-no-results]').exists();

    assert.deepEqual(api.deleteCalls, [{ resource: 'teams', id: 'team-2' }]);

    await click('[data-test-reset-team-filters]');

    assert.dom('[data-test-team-card="team-1"]').exists();

    assert.dom('[data-test-team-card="team-2"]').doesNotExist();

    assert.deepEqual(
      (await api.findAll('projects')).map((project) => project.id),
      ['p-1', 'p-2'],
    );

    assert.deepEqual(
      (await api.findAll('users')).map((user) => user.id),
      ['u-1', 'u-2', 'u-3'],
    );
  });
  test('it prevents deleting a team with assigned projects', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    await click('[data-test-delete-team="team-1"]');

    await click('[data-test-team-delete-confirm]');

    assert.dom('[data-test-team-delete-error]').exists();

    assert.dom('[data-test-team-delete-form]').exists();

    assert.dom('[data-test-team-card="team-1"]').exists();

    assert.dom('[data-test-team-delete-success]').doesNotExist();

    assert.deepEqual(api.deleteCalls, []);
  });
  test('it blocks deletion when an archived project becomes associated with the team', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    await click('[data-test-delete-team="team-2"]');

    api.linkArchivedProject = true;

    await click('[data-test-team-delete-confirm]');

    assert.dom('[data-test-team-delete-error]').exists();

    assert.dom('[data-test-team-card="team-2"]').exists();

    assert.dom('[data-test-team-delete-success]').doesNotExist();

    assert.deepEqual(api.deleteCalls, []);
  });
  test('it cancels team deletion without modifying records', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    await click('[data-test-delete-team="team-2"]');

    await click('[data-test-team-delete-cancel]');

    assert.dom('[data-test-team-delete-form]').doesNotExist();

    assert.dom('[data-test-team-card="team-2"]').exists();

    assert.dom('[data-test-team-delete-success]').doesNotExist();

    assert.dom('[data-test-edit-team="team-2"]').isNotDisabled();

    assert.dom('[data-test-delete-team="team-2"]').isNotDisabled();

    assert.deepEqual(api.deleteCalls, []);
  });
  test('it handles server conflicts when deleting teams', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    api.deleteError = new ApiError('Team has projects', 409);

    await click('[data-test-delete-team="team-2"]');

    await click('[data-test-team-delete-confirm]');

    assert
      .dom('[data-test-team-delete-error]')
      .hasText(
        'This team cannot be deleted because it has assigned projects. Refresh the list and reassign the projects first.',
      );

    assert.dom('[data-test-team-delete-form]').exists();

    assert.dom('[data-test-team-card="team-2"]').exists();

    assert.dom('[data-test-team-delete-success]').doesNotExist();

    assert.deepEqual(api.deleteCalls, [{ resource: 'teams', id: 'team-2' }]);
  });
  test('it preserves the team when deletion fails and allows retrying', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    await visit('/team');

    const api = this.owner.lookup('service:api') as unknown as TeamDeleteApi;

    api.deleteError = new ApiError('Server error', 500);

    await click('[data-test-delete-team="team-2"]');

    await click('[data-test-team-delete-confirm]');

    assert
      .dom('[data-test-team-delete-error]')
      .hasText('Unable to delete the team. Please try again.');

    assert.dom('[data-test-team-card="team-2"]').exists();

    assert.dom('[data-test-team-delete-confirm]').isNotDisabled();

    assert.dom('[data-test-team-delete-success]').doesNotExist();

    api.deleteError = null;

    await click('[data-test-team-delete-confirm]');

    assert.dom('[data-test-team-delete-error]').doesNotExist();

    assert.dom('[data-test-team-delete-success]').exists();

    assert.dom('[data-test-team-card="team-2"]').doesNotExist();

    assert.deepEqual(api.deleteCalls, [
      { resource: 'teams', id: 'team-2' },
      { resource: 'teams', id: 'team-2' },
    ]);
  });
  test('members cannot access team deletion', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/team');

    assert.dom('[data-test-team-list]').exists();

    assert.dom('[data-test-delete-team]').doesNotExist();

    assert.dom('[data-test-team-delete-form]').doesNotExist();
  });
  test('managers cannot access team deletion', async function (assert) {
    this.owner.register('service:api', TeamDeleteApi);

    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: 'u-2',
        name: 'Ali Mohammadi',
        email: 'ali@example.com',
        role: 'manager',
      }),
    );

    await visit('/team');

    assert.dom('[data-test-team-list]').exists();

    assert.dom('[data-test-delete-team]').doesNotExist();

    assert.dom('[data-test-team-delete-form]').doesNotExist();
  });
  test('it displays team details with members and related projects', async function (assert) {
    await visit('/team/team-1');

    assert.dom('[data-test-team-details]').exists();

    assert.dom('[data-test-team-details-name]').hasText('Development');

    assert.dom('[data-test-team-overview]').exists();

    assert.dom('[data-test-team-overview-leader-name]').hasText('Sara Ahmadi');

    assert.dom('[data-test-team-overview-member-count]').hasText('3');

    assert.dom('[data-test-team-overview-project-count]').hasText('2');

    assert.dom('[data-test-team-members]').exists();

    assert.dom('[data-test-team-member]').exists({ count: 3 });

    assert.dom('[data-test-team-member="u-1"]').exists();

    assert.dom('[data-test-team-member="u-2"]').exists();

    assert.dom('[data-test-team-member="u-3"]').exists();

    assert.dom('[data-test-team-member-leader]').exists({ count: 1 });

    assert.dom('[data-test-team-member-role]').exists({ count: 3 });

    assert.dom('[data-test-team-member-status]').exists({ count: 3 });

    assert.dom('[data-test-team-projects]').exists();

    assert.dom('[data-test-team-project]').exists({ count: 2 });

    assert.dom('[data-test-team-project="p-1"]').exists();

    assert.dom('[data-test-team-project="p-2"]').exists();

    assert
      .dom('[data-test-team-project-view="p-1"]')
      .hasAttribute('href', '/projects/p-1');
  });
  test('it navigates to project details from team details', async function (assert) {
    await visit('/team/team-1');

    await click('[data-test-team-project-view="p-1"]');

    assert.strictEqual(currentURL(), '/projects/p-1');

    assert.dom('[data-test-project-details-name]').hasText('TaskFlow Platform');
  });
  test('it displays empty states when team has no resolved relations', async function (assert) {
    this.owner.register('service:api', EmptyTeamRelationsApi);

    await visit('/team/team-1');

    assert.dom('[data-test-team-details]').exists();

    assert.dom('[data-test-team-members-empty]').exists();

    assert.dom('[data-test-team-projects-empty]').exists();
  });
  test('it displays inactive team members correctly', async function (assert) {
    this.owner.register('service:api', InactiveTeamMemberApi);

    await visit('/team/team-1');

    assert
      .dom('[data-test-team-member="u-2"] [data-test-team-member-status]')
      .hasText('Inactive');
  });
  test('it handles a missing team', async function (assert) {
    await visit('/team/missing-team');

    assert.dom('[data-test-team-details-error]').exists();

    assert.dom('[data-test-team-details]').doesNotExist();
  });
  test('it handles team details API errors', async function (assert) {
    this.owner.register('service:api', FailingApiService);

    await visit('/team/team-1');

    assert.dom('[data-test-team-details-error]').exists();

    assert.dom('[data-test-team-details]').doesNotExist();
  });
  test('it allows members to view team details', async function (assert) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(MEMBER_USER));

    await visit('/team/team-1');

    assert.strictEqual(currentURL(), '/team/team-1');

    assert.dom('[data-test-team-details]').exists();

    assert.dom('[data-test-team-members]').exists();

    assert.dom('[data-test-team-projects]').exists();
  });
});
