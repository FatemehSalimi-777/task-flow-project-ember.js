import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import type LocaleService from 'taskflow/services/locale';
import type { CalendarEvent } from 'taskflow/types/calendar';
import type { TaskStatus } from 'taskflow/types/entities';
import type { IconName } from 'taskflow/constants/icons';

interface CalendarViewSignature {
  Args: {
    events: CalendarEvent[];
  };
}

interface CalendarDay {
  dateKey: string;
  dayNumber: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  visibleEvents: CalendarEvent[];
  remainingEventCount: number;
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const TASK_STATUS_CLASSES: Record<TaskStatus, string> = {
  todo: 'bg-surface-hover text-muted',
  'in-progress': 'bg-info-soft text-info',
  review: 'bg-warning-soft text-warning',
  completed: 'bg-success-soft text-success',
};

function atNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

function addDays(date: Date, amount: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + amount,
    12,
  );
}

function dateKey(date: Date): string {
  const year = date.getFullYear().toString().padStart(4, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function monthKey(date: Date, formatter: Intl.DateTimeFormat): string {
  const parts = formatter.formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;

  return `${year}-${month}`;
}

function findMonthBoundary(
  date: Date,
  formatter: Intl.DateTimeFormat,
  direction: -1 | 1,
): Date {
  const targetMonth = monthKey(date, formatter);
  let current = atNoon(date);

  for (let index = 0; index < 32; index++) {
    const candidate = addDays(current, direction);

    if (monthKey(candidate, formatter) !== targetMonth) {
      return current;
    }

    current = candidate;
  }

  return current;
}

function eventClasses(event: CalendarEvent): string {
  if (event.kind === 'task-deadline') {
    return TASK_STATUS_CLASSES[event.status];
  }

  if (event.kind === 'project-start') {
    return 'border border-success bg-success-soft text-success';
  }

  return 'border border-warning bg-warning-soft text-warning';
}

export default class CalendarView extends Component<CalendarViewSignature> {
  @service declare locale: LocaleService;

  @tracked displayedDate = atNoon(new Date());

  get calendarSystem(): 'persian' | 'gregory' {
    return this.locale.isPersian ? 'persian' : 'gregory';
  }

  get weekStartsOn(): number {
    return this.locale.isPersian ? 6 : 0;
  }

  get datePartsFormatter(): Intl.DateTimeFormat {
    return new Intl.DateTimeFormat(this.locale.currentLocale, {
      calendar: this.calendarSystem,
      numberingSystem: 'latn',
      year: 'numeric',
      month: 'numeric',
    });
  }

  get monthLabel(): string {
    return new Intl.DateTimeFormat(this.locale.currentLocale, {
      calendar: this.calendarSystem,
      year: 'numeric',
      month: 'long',
    }).format(this.displayedDate);
  }

  get previousIcon(): IconName {
    return this.locale.isPersian ? 'chevron-right' : 'chevron-left';
  }

  get nextIcon(): IconName {
    return this.locale.isPersian ? 'chevron-left' : 'chevron-right';
  }

  get weekdayLabels(): string[] {
    const formatter = new Intl.DateTimeFormat(this.locale.currentLocale, {
      weekday: 'short',
    });

    const sunday = new Date(2024, 0, 7, 12);
    const firstDay = addDays(sunday, this.weekStartsOn);

    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(addDays(firstDay, index)),
    );
  }

  get eventsByDate(): Map<string, CalendarEvent[]> {
    const grouped = new Map<string, CalendarEvent[]>();

    for (const event of this.args.events) {
      const existing = grouped.get(event.date) ?? [];

      existing.push(event);
      grouped.set(event.date, existing);
    }

    return grouped;
  }

  get calendarDays(): CalendarDay[] {
    const formatter = this.datePartsFormatter;

    const firstDay = findMonthBoundary(this.displayedDate, formatter, -1);

    const lastDay = findMonthBoundary(this.displayedDate, formatter, 1);

    const currentMonth = monthKey(this.displayedDate, formatter);

    const monthLength =
      Math.round(
        (Date.UTC(
          lastDay.getFullYear(),
          lastDay.getMonth(),
          lastDay.getDate(),
        ) -
          Date.UTC(
            firstDay.getFullYear(),
            firstDay.getMonth(),
            firstDay.getDate(),
          )) /
          DAY_IN_MS,
      ) + 1;

    const offset = (firstDay.getDay() - this.weekStartsOn + 7) % 7;

    const gridStart = addDays(firstDay, -offset);

    const weekCount = Math.max(5, Math.ceil((offset + monthLength) / 7));

    const today = dateKey(new Date());

    const dayFormatter = new Intl.DateTimeFormat(this.locale.currentLocale, {
      calendar: this.calendarSystem,
      day: 'numeric',
    });

    const eventsByDate = this.eventsByDate;

    return Array.from({ length: weekCount * 7 }, (_, index): CalendarDay => {
      const date = addDays(gridStart, index);
      const key = dateKey(date);
      const events = eventsByDate.get(key) ?? [];

      return {
        dateKey: key,
        dayNumber: dayFormatter.format(date),
        isCurrentMonth: monthKey(date, formatter) === currentMonth,
        isToday: key === today,
        visibleEvents: events.slice(0, 2),
        remainingEventCount: Math.max(events.length - 2, 0),
      };
    });
  }

  @action
  previousMonth(): void {
    const firstDay = findMonthBoundary(
      this.displayedDate,
      this.datePartsFormatter,
      -1,
    );

    this.displayedDate = addDays(firstDay, -1);
  }

  @action
  nextMonth(): void {
    const lastDay = findMonthBoundary(
      this.displayedDate,
      this.datePartsFormatter,
      1,
    );

    this.displayedDate = addDays(lastDay, 1);
  }

  @action
  goToToday(): void {
    this.displayedDate = atNoon(new Date());
  }

  <template>
    <section
      class="mt-6 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
      data-test-calendar-view
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <Button
            @variant="outline"
            @size="sm"
            @onClick={{this.previousMonth}}
            aria-label={{t "calendar.previous-month"}}
            data-test-calendar-previous
          >
            <Icon @name={{this.previousIcon}} @size="sm" />
          </Button>

          <h2
            class="min-w-36 text-center text-lg font-semibold text-content"
            data-test-calendar-month
          >
            {{this.monthLabel}}
          </h2>

          <Button
            @variant="outline"
            @size="sm"
            @onClick={{this.nextMonth}}
            aria-label={{t "calendar.next-month"}}
            data-test-calendar-next
          >
            <Icon @name={{this.nextIcon}} @size="sm" />
          </Button>
        </div>

        <Button
          @variant="outline"
          @size="sm"
          @onClick={{this.goToToday}}
          data-test-calendar-today
        >
          <Icon @name="calendar" @size="sm" />
          {{t "calendar.today"}}
        </Button>
      </div>

      <div
        class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"
        aria-label={{t "calendar.legend"}}
      >
        <span class="text-xs font-semibold text-muted">
          {{t "calendar.events.task-deadline"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm bg-surface-hover ring-1 ring-border"
          ></span>
          {{t "dashboard.status.todo"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm bg-info-soft ring-1 ring-info"
          ></span>
          {{t "dashboard.status.in-progress"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm bg-warning-soft ring-1 ring-warning"
          ></span>
          {{t "dashboard.status.review"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm bg-success-soft ring-1 ring-success"
          ></span>
          {{t "dashboard.status.completed"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm border border-success bg-success-soft"
          ></span>
          {{t "calendar.events.project-start"}}
        </span>

        <span class="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            class="size-2.5 rounded-sm border border-warning bg-warning-soft"
          ></span>
          {{t "calendar.events.project-deadline"}}
        </span>
      </div>

      <div class="mt-5 overflow-x-auto">
        <div class="min-w-[44rem]">
          <div class="grid grid-cols-7 border-b border-border">
            {{#each this.weekdayLabels as |weekday|}}
              <div
                class="px-2 py-3 text-center text-xs font-semibold text-muted"
              >
                {{weekday}}
              </div>
            {{/each}}
          </div>

          <div
            class="grid grid-cols-7 gap-px overflow-hidden rounded-card border border-border bg-border"
            data-test-calendar-grid
          >
            {{#each this.calendarDays as |day|}}
              <div
                class="min-h-28 min-w-0 p-2 sm:p-3
                  {{if day.isCurrentMonth 'bg-surface' 'bg-background'}}"
                data-test-calendar-day={{day.dateKey}}
              >
                <time
                  datetime={{day.dateKey}}
                  class="inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold
                    {{if day.isToday 'bg-brand text-on-brand' 'text-content'}}
                    {{unless day.isCurrentMonth 'opacity-50'}}"
                >
                  {{day.dayNumber}}
                </time>

                <div class="mt-2 space-y-1">
                  {{#each day.visibleEvents as |event|}}
                    <div
                      class="block truncate rounded px-1.5 py-1 text-start text-[0.65rem] leading-tight
                        {{eventClasses event}}"
                      title={{event.title}}
                      data-test-calendar-event={{event.id}}
                    >
                      {{event.title}}
                    </div>
                  {{/each}}

                  {{#if day.remainingEventCount}}
                    <span class="block truncate px-1 text-[0.65rem] text-muted">
                      {{t "calendar.more-events" count=day.remainingEventCount}}
                    </span>
                  {{/if}}
                </div>
              </div>
            {{/each}}
          </div>
        </div>
      </div>
    </section>
  </template>
}
