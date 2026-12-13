import Service from '@ember/service';
import { module, test } from 'qunit';
import { visit, fillIn, select, click, findAll } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';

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

  findAll<K extends ResourceName>(resource: K): Promise<EntityMap[K][]> {
    const records: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      teams: this.teams,
      users: this.users,
      projects: [
        PROJECT,
        {
          ...PROJECT,
          id: 'p-2',
          name: 'Website Redesign',
        },
      ],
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

class EmptyTeamCreateApi extends TeamCreateApi {
  protected override teams: Team[] = [];
}

class FailingTeamCreateApi extends TeamFoundationApi {
  createRecord(): Promise<Team> {
    return Promise.reject(new Error('API unavailable'));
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
    this.owner.register('service:api', MultipleTeamsApi);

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
});
