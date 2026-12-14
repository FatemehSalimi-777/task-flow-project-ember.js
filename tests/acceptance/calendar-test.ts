import Service from '@ember/service';
import { module, test } from 'qunit';
import { visit, findAll, click, find, select } from '@ember/test-helpers';

import { setupApplicationTest } from 'taskflow/tests/helpers';
import { LOCALE_STORAGE_KEY } from 'taskflow/types/locale';

import {
  ADMIN_USER,
  isolateSession,
} from 'taskflow/tests/helpers/mock-session';

import type {
  EntityMap,
  Project,
  ResourceName,
  Task,
} from 'taskflow/types/entities';

function dateInCurrentMonth(day: number): string {
  const now = new Date();

  const year = now.getFullYear().toString().padStart(4, '0');
  const month = (now.getMonth() + 1).toString().padStart(2, '0');

  return `${year}-${month}-${day.toString().padStart(2, '0')}`;
}

const TASKS: Task[] = [
  {
    id: 'task-later',
    projectId: 'project-1',
    title: 'Prepare release notes',
    description: '',
    status: 'todo',
    priority: 'medium',
    assigneeId: null,
    reporterId: 'u-1',
    tags: [],
    position: 1,
    estimatedHours: 2,
    dueDate: dateInCurrentMonth(15),
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'task-earlier',
    projectId: 'project-1',
    title: 'Fix login validation',
    description: '',
    status: 'in-progress',
    priority: 'high',
    assigneeId: 'u-1',
    reporterId: 'u-1',
    tags: [],
    position: 2,
    estimatedHours: 3,
    dueDate: dateInCurrentMonth(10),
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'task-no-deadline',
    projectId: 'project-1',
    title: 'Review documentation',
    description: '',
    status: 'todo',
    priority: 'low',
    assigneeId: null,
    reporterId: 'u-1',
    tags: [],
    position: 3,
    estimatedHours: 1,
    dueDate: null,
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
  },
];

const PROJECTS: Project[] = [
  {
    id: 'project-1',
    name: 'TaskFlow Platform',
    description: 'Main application project',
    status: 'active',
    priority: 'high',
    color: '#6366f1',
    ownerId: 'u-1',
    teamId: 'team-1',
    memberIds: ['u-1'],
    startDate: dateInCurrentMonth(5),
    dueDate: dateInCurrentMonth(20),
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
  },
];

class CalendarApi extends Service {
  findAll<K extends ResourceName>(resource: K): Promise<EntityMap[K][]> {
    const records: Partial<{
      [P in ResourceName]: EntityMap[P][];
    }> = {
      tasks: TASKS,
      projects: PROJECTS,
    };

    const result: EntityMap[K][] = records[resource] ?? [];

    return Promise.resolve(result);
  }
}

module('Acceptance | calendar', function (hooks) {
  setupApplicationTest(hooks);

  let restoreSession: () => void;
  let previousLocale: string | null;
  let previousLang: string;
  let previousDirection: string;

  hooks.beforeEach(function () {
    restoreSession = isolateSession(ADMIN_USER);

    this.owner.register('service:api', CalendarApi);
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

  test('it displays task deadlines and project milestones in chronological order', async function (assert) {
    await visit('/calendar');

    assert.dom('[data-test-calendar-view]').exists();

    assert.dom('[data-test-calendar-grid]').exists();

    assert.dom('[data-test-calendar-event]').exists({ count: 4 });

    const renderedIds = findAll('[data-test-calendar-event]').map((element) =>
      element.getAttribute('data-test-calendar-event'),
    );

    assert.deepEqual(renderedIds, [
      'project:project-1:start',
      'task:task-earlier:deadline',
      'task:task-later:deadline',
      'project:project-1:deadline',
    ]);

    assert
      .dom('[data-test-calendar-event="task:task-earlier:deadline"]')
      .hasText('Fix login validation');

    assert
      .dom('[data-test-calendar-event="task:task-later:deadline"]')
      .hasText('Prepare release notes');

    assert
      .dom('[data-test-calendar-event="task:task-no-deadline:deadline"]')
      .doesNotExist();
  });
  test('it navigates between months and returns to today', async function (assert) {
    await visit('/calendar');

    const getMonthLabel = () =>
      find('[data-test-calendar-month]')?.textContent?.trim() ?? '';

    const currentMonth = getMonthLabel();

    assert.ok(currentMonth, 'The current month is displayed');

    await click('[data-test-calendar-previous]');

    assert.notEqual(
      getMonthLabel(),
      currentMonth,
      'Previous month is displayed',
    );

    await click('[data-test-calendar-next]');

    assert.strictEqual(
      getMonthLabel(),
      currentMonth,
      'Next month returns to the original month',
    );

    await click('[data-test-calendar-next]');

    assert.notEqual(
      getMonthLabel(),
      currentMonth,
      'Next month navigation works',
    );

    await click('[data-test-calendar-today]');

    assert.strictEqual(
      getMonthLabel(),
      currentMonth,
      'Today returns to the current month',
    );
  });
  test('it updates calendar locale, direction, and week start', async function (assert) {
    await visit('/calendar');

    const getMonthLabel = () =>
      find('[data-test-calendar-month]')?.textContent?.trim() ?? '';

    const getFirstDay = () =>
      find('[data-test-calendar-day]')?.getAttribute(
        'data-test-calendar-day',
      ) ?? '';

    const englishMonth = getMonthLabel();
    const englishFirstDay = getFirstDay();

    assert.strictEqual(document.documentElement.lang, 'en-us');
    assert.strictEqual(document.documentElement.dir, 'ltr');

    assert.strictEqual(
      new Date(`${englishFirstDay}T12:00:00`).getDay(),
      0,
      'English calendar starts on Sunday',
    );

    await select('[data-test-language-select]', 'fa-ir');

    assert.dom('[data-test-language-select]').hasValue('fa-ir');

    assert.strictEqual(document.documentElement.lang, 'fa-ir');
    assert.strictEqual(document.documentElement.dir, 'rtl');

    assert.notEqual(
      getMonthLabel(),
      englishMonth,
      'Month label changes to the Persian calendar',
    );

    const persianFirstDay = getFirstDay();

    assert.strictEqual(
      new Date(`${persianFirstDay}T12:00:00`).getDay(),
      6,
      'Persian calendar starts on Saturday',
    );

    assert
      .dom(
        `[data-test-calendar-day="${dateInCurrentMonth(10)}"] [data-test-calendar-event="task:task-earlier:deadline"]`,
      )
      .exists('Task deadline remains attached to its Gregorian date');

    await select('[data-test-language-select]', 'en-us');

    assert.strictEqual(document.documentElement.dir, 'ltr');

    assert.strictEqual(
      getMonthLabel(),
      englishMonth,
      'Returning to English restores the Gregorian month label',
    );
  });
});
