import Service from '@ember/service';
import { module, test } from 'qunit';
import { visit } from '@ember/test-helpers';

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
});
