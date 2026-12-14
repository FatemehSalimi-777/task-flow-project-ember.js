import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { Priority, TaskStatus } from 'taskflow/types/entities';

import type { ReportsModel } from 'taskflow/types/reports';

interface ReportsSignature {
  Args: {
    model: ReportsModel | null;
  };
}

const STATUS_CLASSES: Record<TaskStatus, string> = {
  todo: 'accent-info',
  'in-progress': 'accent-brand',
  review: 'accent-warning',
  completed: 'accent-success',
};

const PRIORITY_CLASSES: Record<Priority, string> = {
  low: 'accent-info',
  medium: 'accent-brand',
  high: 'accent-warning',
  urgent: 'accent-danger',
};

function statusClass(status: TaskStatus): string {
  return STATUS_CLASSES[status];
}

function priorityClass(priority: Priority): string {
  return PRIORITY_CLASSES[priority];
}

const ReportsPage: TOC<ReportsSignature> = <template>
  <section class="mx-auto max-w-7xl" data-test-reports-view>
    <div>
      <h1 class="text-page-title font-bold text-content" data-test-page-title>
        {{t "nav.reports"}}
      </h1>

      <p class="mt-1 text-muted">
        {{t "reports.description"}}
      </p>
    </div>

    {{#if @model}}
      {{! KPI Overview }}

      <div
        class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      >
        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.total-projects"}}
            </p>
            <Icon @name="folder" class="text-brand" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-report-total-projects
          >
            {{@model.stats.totalProjects}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.total-tasks"}}
            </p>
            <Icon @name="list-checks" class="text-brand" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-report-total-tasks
          >
            {{@model.stats.totalTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.completed-tasks"}}
            </p>
            <Icon @name="check" class="text-success" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-success"
            data-test-report-completed
          >
            {{@model.stats.completedTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.open-tasks"}}
            </p>
            <Icon @name="list-checks" class="text-info" />
          </div>
          <p class="mt-3 text-3xl font-bold text-content" data-test-report-open>
            {{@model.stats.openTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.overdue-tasks"}}
            </p>
            <Icon @name="info" class="text-danger" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-danger"
            data-test-report-overdue
          >
            {{@model.stats.overdueTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.unassigned-tasks"}}
            </p>
            <Icon @name="user" class="text-warning" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-report-unassigned
          >
            {{@model.stats.unassignedTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.completion-rate"}}
            </p>
            <Icon @name="chart-bar" class="text-success" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-success"
            data-test-report-completion-rate
          >
            {{@model.stats.completionRate}}%
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.estimated-hours"}}
            </p>
            <Icon @name="calendar" class="text-brand" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-report-estimated-hours
          >
            {{@model.stats.estimatedHours}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "reports.stats.active-members"}}
            </p>
            <Icon @name="user" class="text-brand" />
          </div>
          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-report-active-members
          >
            {{@model.stats.activeMembers}}
          </p>
        </div>
      </div>

      {{! Task Analytics }}

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section
          class="rounded-card border border-border bg-surface p-6 shadow-card"
        >
          <h2 class="font-semibold text-content">
            {{t "reports.task-status"}}
          </h2>

          {{#if @model.stats.totalTasks}}
            <div class="mt-6 flex flex-col gap-5">
              {{#each @model.statusDistribution as |item|}}
                <div data-test-report-status={{item.status}}>
                  <div class="mb-2 flex items-center justify-between gap-3">
                    <span class="text-sm font-medium text-content">
                      {{t item.labelKey}}
                    </span>
                    <span class="text-sm font-semibold text-content">
                      {{item.count}}
                      ·
                      {{item.percentage}}%
                    </span>
                  </div>

                  <progress
                    class="h-2 w-full {{statusClass item.status}}"
                    value={{item.percentage}}
                    max="100"
                    aria-label={{t item.labelKey}}
                  ></progress>
                </div>
              {{/each}}
            </div>
          {{else}}
            <p class="mt-6 py-6 text-center text-muted">
              {{t "reports.no-tasks"}}
            </p>
          {{/if}}
        </section>

        <section
          class="rounded-card border border-border bg-surface p-6 shadow-card"
        >
          <h2 class="font-semibold text-content">
            {{t "reports.task-priority"}}
          </h2>

          {{#if @model.stats.totalTasks}}
            <div class="mt-6 flex flex-col gap-5">
              {{#each @model.priorityDistribution as |item|}}
                <div data-test-report-priority={{item.priority}}>
                  <div class="mb-2 flex items-center justify-between gap-3">
                    <span class="text-sm font-medium text-content">
                      {{t item.labelKey}}
                    </span>
                    <span class="text-sm font-semibold text-content">
                      {{item.count}}
                      ·
                      {{item.percentage}}%
                    </span>
                  </div>

                  <progress
                    class="h-2 w-full {{priorityClass item.priority}}"
                    value={{item.percentage}}
                    max="100"
                    aria-label={{t item.labelKey}}
                  ></progress>
                </div>
              {{/each}}
            </div>
          {{else}}
            <p class="mt-6 py-6 text-center text-muted">
              {{t "reports.no-tasks"}}
            </p>
          {{/if}}
        </section>
      </div>

      {{! Project Performance }}

      <section
        class="mt-6 rounded-card border border-border bg-surface p-6 shadow-card"
      >
        <h2 class="font-semibold text-content">
          {{t "reports.project-performance"}}
        </h2>

        <div class="mt-6 flex flex-col gap-6">
          {{#each @model.projects as |item|}}
            <article
              class="border-b border-border pb-5 last:border-0 last:pb-0"
              data-test-report-project={{item.project.id}}
            >
              <div class="flex flex-wrap items-center justify-between gap-3">
                <LinkTo
                  @route="project-details"
                  @model={{item.project.id}}
                  class="font-semibold text-content hover:text-brand hover:underline"
                >
                  {{item.project.name}}
                </LinkTo>

                <span class="text-sm font-semibold text-brand">
                  {{item.progress}}%
                </span>
              </div>

              <progress
                class="mt-3 h-2 w-full accent-brand"
                value={{item.progress}}
                max="100"
                aria-label={{item.project.name}}
              ></progress>

              <div
                class="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
              >
                <span>
                  {{t
                    "reports.completed-of-total"
                    completed=item.completedTasks
                    total=item.totalTasks
                  }}
                </span>

                {{#if item.overdueTasks}}
                  <span class="font-medium text-danger">
                    {{t "reports.overdue-count" count=item.overdueTasks}}
                  </span>
                {{/if}}
              </div>
            </article>
          {{else}}
            <p class="py-6 text-center text-muted">
              {{t "reports.no-projects"}}
            </p>
          {{/each}}
        </div>
      </section>

      {{! Team Workload }}

      <section
        class="mt-6 rounded-card border border-border bg-surface p-6 shadow-card"
      >
        <h2 class="font-semibold text-content">
          {{t "reports.team-workload"}}
        </h2>

        <div class="mt-6 grid gap-4 md:grid-cols-2">
          {{#each @model.members as |item|}}
            <article
              class="rounded-card border border-border p-4"
              data-test-report-member={{item.user.id}}
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-semibold text-content">
                  {{item.user.name}}
                </h3>

                {{#if item.user.active}}
                  <span class="text-xs font-medium text-success">
                    {{t "reports.member.active"}}
                  </span>
                {{else}}
                  <span class="text-xs font-medium text-muted">
                    {{t "reports.member.inactive"}}
                  </span>
                {{/if}}
              </div>

              <div class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <p class="text-xs text-muted">
                    {{t "reports.member.assigned-tasks"}}
                  </p>
                  <p class="mt-1 text-xl font-semibold text-content">
                    {{item.assignedTasks}}
                  </p>
                </div>

                <div>
                  <p class="text-xs text-muted">
                    {{t "reports.member.completed-tasks"}}
                  </p>
                  <p class="mt-1 text-xl font-semibold text-success">
                    {{item.completedTasks}}
                  </p>
                </div>

                <div>
                  <p class="text-xs text-muted">
                    {{t "reports.member.open-tasks"}}
                  </p>
                  <p class="mt-1 text-xl font-semibold text-content">
                    {{item.activeTasks}}
                  </p>
                </div>

                <div>
                  <p class="text-xs text-muted">
                    {{t "reports.member.overdue-tasks"}}
                  </p>
                  <p class="mt-1 text-xl font-semibold text-danger">
                    {{item.overdueTasks}}
                  </p>
                </div>

                <div>
                  <p class="text-xs text-muted">
                    {{t "reports.member.estimated-hours"}}
                  </p>
                  <p class="mt-1 text-xl font-semibold text-content">
                    {{item.estimatedHours}}
                  </p>
                </div>
              </div>
            </article>
          {{else}}
            <p class="py-6 text-center text-muted">
              {{t "reports.no-members"}}
            </p>
          {{/each}}
        </div>
      </section>
    {{else}}
      <div
        class="mt-8 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-reports-error
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="info" @size="lg" />
          <p class="font-semibold">
            {{t "reports.load-error"}}
          </p>
        </div>

        <p class="mt-3 text-sm text-content">
          {{t "dashboard.retry-message"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default ReportsPage;
