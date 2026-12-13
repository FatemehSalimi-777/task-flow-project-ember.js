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

  findAll<K extends ResourceName>(resource: K): Promise<EntityMap[K][]> {
    const records: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      teams: this.teams,
      users: USERS,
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

    assert.dom('[data-test-team-member-count]').hasText(/^[3۳٣]\s/);

    assert.dom('[data-test-team-project-count]').hasText(/^[2۲٢]\s/);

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

    assert.dom('[data-test-team-member-count]').hasText(/^[1۱١]\s/);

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
});
