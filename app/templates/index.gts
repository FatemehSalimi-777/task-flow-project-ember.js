import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import TaskStatusChart from 'taskflow/components/dashboard/task-status-chart';
import DashboardTaskList from 'taskflow/components/dashboard/task-list';
import ActivityFeed from 'taskflow/components/dashboard/activity-feed';

import type { DashboardModel } from 'taskflow/types/dashboard';

interface DashboardSignature {
  Args: {
    model: DashboardModel | null;
  };
}

const Dashboard: TOC<DashboardSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <div
      class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h1 class="text-page-title font-bold text-content" data-test-page-title>
          {{t "nav.dashboard"}}
        </h1>

        <p class="mt-1 text-muted">
          {{t "dashboard.description"}}
        </p>
      </div>

      <LinkTo
        @route="projects"
        class="inline-flex min-h-10 items-center justify-center gap-2 rounded-button bg-brand px-4 py-2 font-medium text-on-brand hover:bg-brand-hover"
      >
        <Icon @name="folder" @size="sm" />
        {{t "dashboard.view-projects"}}
      </LinkTo>
    </div>

    {{#if @model}}
      <div class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "nav.projects"}}
            </p>

            <Icon @name="folder" class="text-brand" />
          </div>

          <p
            class="mt-3 text-3xl font-bold text-content"
            data-test-total-projects
          >
            {{@model.stats.totalProjects}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "nav.tasks"}}
            </p>

            <Icon @name="list-checks" class="text-brand" />
          </div>

          <p class="mt-3 text-3xl font-bold text-content" data-test-total-tasks>
            {{@model.stats.totalTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "dashboard.completed"}}
            </p>

            <Icon @name="check" class="text-success" />
          </div>

          <p
            class="mt-3 text-3xl font-bold text-success"
            data-test-completed-tasks
          >
            {{@model.stats.completedTasks}}
          </p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div class="flex items-center justify-between">
            <p class="text-sm text-muted">
              {{t "dashboard.overdue"}}
            </p>

            <Icon @name="info" class="text-danger" />
          </div>

          <p
            class="mt-3 text-3xl font-bold text-danger"
            data-test-overdue-tasks
          >
            {{@model.stats.overdueTasks}}
          </p>
        </div>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section
          class="rounded-card border border-border bg-surface p-6 xl:col-span-2"
        >
          <h2 class="text-heading font-semibold">
            {{t "dashboard.project-progress"}}
          </h2>

          <div class="mt-6 flex flex-col gap-6">
            {{#each @model.projects as |item|}}
              <div
                class="flex flex-col gap-2"
                data-test-project-progress={{item.project.id}}
              >
                <div class="flex items-center justify-between gap-3">
                  <p class="font-medium text-content">
                    {{item.project.name}}
                  </p>

                  <span class="text-sm font-semibold text-brand">
                    {{item.progress}}%
                  </span>
                </div>

                <progress
                  class="h-2 w-full accent-brand"
                  value={{item.progress}}
                  max="100"
                  aria-label={{item.project.name}}
                ></progress>

                <p class="text-xs text-muted">
                  {{t
                    "dashboard.task-progress"
                    completed=item.completedTasks
                    total=item.totalTasks
                  }}
                </p>
              </div>
            {{else}}
              <p class="py-6 text-center text-muted">
                {{t "dashboard.no-projects"}}
              </p>
            {{/each}}
          </div>
        </section>

        <section class="rounded-card border border-border bg-surface p-6">
          <div class="flex items-center justify-between">
            <h2 class="font-semibold text-content">
              {{t "dashboard.active-members"}}
            </h2>

            <Icon @name="user" class="text-brand" />
          </div>

          <p
            class="mt-6 text-4xl font-bold text-content"
            data-test-active-members
          >
            {{@model.stats.activeMembers}}
          </p>

          <LinkTo
            @route="team"
            class="mt-6 inline-flex text-sm font-medium text-brand hover:underline"
          >
            {{t "nav.team"}}
          </LinkTo>
        </section>
      </div>
      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <TaskStatusChart @items={{@model.statusDistribution}} />

        <ActivityFeed @activities={{@model.recentActivity}} />

        <DashboardTaskList
          @titleKey="dashboard.my-tasks"
          @icon="list-checks"
          @tasks={{@model.myTasks}}
          @emptyKey="dashboard.no-my-tasks"
          @testId="my-tasks"
        />

        <DashboardTaskList
          @titleKey="dashboard.upcoming-deadlines"
          @icon="calendar"
          @tasks={{@model.upcomingDeadlines}}
          @emptyKey="dashboard.no-upcoming-deadlines"
          @testId="upcoming-deadlines"
        />
      </div>
    {{else}}
      <div
        class="mt-8 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-dashboard-error
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="info" @size="lg" />

          <p class="font-semibold">
            {{t "dashboard.load-error"}}
          </p>
        </div>

        <p class="mt-3 text-sm text-content">
          {{t "dashboard.retry-message"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default Dashboard;
