import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t, formatDate } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { ProjectDetailsModel } from 'taskflow/types/project-details';

interface ProjectDetailsSignature {
  Args: {
    model: ProjectDetailsModel;
  };
}

const ProjectDetailsPage: TOC<ProjectDetailsSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <LinkTo
      @route="projects"
      class="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-project-details-back
    >
      <Icon @name="folder" @size="sm" />
      {{t "projects.details.back"}}
    </LinkTo>

    {{#let @model.details as |details|}}
      {{#if details}}
        <div class="mt-5" data-test-project-details>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0">
              <h1
                class="break-words text-page-title font-bold text-content"
                data-test-page-title
                data-test-project-details-name
              >
                {{details.project.name}}
              </h1>

              <p class="mt-2 whitespace-pre-wrap break-words text-muted">
                {{#if details.project.description}}
                  {{details.project.description}}
                {{else}}
                  {{t "projects.no-description"}}
                {{/if}}
              </p>
            </div>

            <span
              class="rounded-full bg-surface-hover px-3 py-1 text-sm font-medium text-content"
            >
              {{t details.statusKey}}
            </span>
          </div>

          <div class="mt-6 grid gap-6 xl:grid-cols-3">
            <section
              class="rounded-card border border-border bg-surface p-6 shadow-card xl:col-span-2"
            >
              <h2 class="font-semibold text-content">
                {{t "projects.details.overview"}}
              </h2>

              <dl class="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.create.owner"}}
                  </dt>
                  <dd
                    class="mt-1 font-medium text-content"
                    data-test-details-owner
                  >
                    {{#if details.ownerName}}
                      {{details.ownerName}}
                    {{else}}
                      {{t "projects.unknown-owner"}}
                    {{/if}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "nav.team"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{#if details.teamName}}
                      {{details.teamName}}
                    {{else}}
                      {{t "projects.details.unknown-team"}}
                    {{/if}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.status"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{t details.statusKey}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.priority"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{t details.priorityKey}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.create.start-date"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{#if details.startDate}}
                      {{formatDate details.startDate}}
                    {{else}}
                      {{t "projects.details.no-date"}}
                    {{/if}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.create.due-date"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{#if details.dueDate}}
                      {{formatDate details.dueDate}}
                    {{else}}
                      {{t "projects.no-deadline"}}
                    {{/if}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.details.created-at"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{formatDate details.createdAt}}
                  </dd>
                </div>

                <div>
                  <dt class="text-sm text-muted">
                    {{t "projects.details.updated-at"}}
                  </dt>
                  <dd class="mt-1 font-medium text-content">
                    {{formatDate details.updatedAt}}
                  </dd>
                </div>
              </dl>
            </section>

            <section
              class="rounded-card border border-border bg-surface p-6 shadow-card"
            >
              <h2 class="font-semibold text-content">
                {{t "projects.progress"}}
              </h2>

              <p class="mt-6 text-4xl font-bold text-brand">
                {{details.progress}}%
              </p>

              <progress
                class="mt-4 h-3 w-full accent-brand"
                value={{details.progress}}
                max="100"
                aria-label={{t "projects.progress"}}
                data-test-details-progress
              ></progress>

              <p class="mt-3 text-sm text-muted">
                {{t
                  "dashboard.task-progress"
                  completed=details.completedTasks
                  total=details.totalTasks
                }}
              </p>

              <div class="mt-6 border-t border-border pt-5">
                <p class="text-sm text-muted">
                  {{t "nav.tasks"}}
                </p>
                <p class="mt-1 text-2xl font-bold text-content">
                  {{details.totalTasks}}
                </p>
              </div>
            </section>
          </div>

          <div class="mt-6 grid gap-6 xl:grid-cols-3">
            <section
              class="rounded-card border border-border bg-surface p-6 shadow-card xl:col-span-2"
            >
              <h2 class="font-semibold text-content">
                {{t "projects.details.tasks"}}
              </h2>

              <div class="mt-4 divide-y divide-border">
                {{#each details.tasks as |item|}}
                  <article class="py-4" data-test-details-task={{item.task.id}}>
                    <div
                      class="flex flex-wrap items-start justify-between gap-3"
                    >
                      <h3 class="font-medium text-content">
                        {{item.task.title}}
                      </h3>

                      <span
                        class="rounded-full bg-surface-hover px-3 py-1 text-xs text-content"
                      >
                        {{t item.statusKey}}
                      </span>
                    </div>

                    <div class="mt-2 flex flex-wrap gap-3 text-xs text-muted">
                      <span>
                        {{#if item.assigneeName}}
                          {{item.assigneeName}}
                        {{else}}
                          {{t "projects.details.unassigned"}}
                        {{/if}}
                      </span>

                      <span>
                        {{t item.priorityKey}}
                      </span>

                      {{#if item.dueDate}}
                        <time datetime={{item.task.dueDate}}>
                          {{formatDate item.dueDate}}
                        </time>
                      {{/if}}
                    </div>
                  </article>
                {{else}}
                  <p class="py-6 text-center text-sm text-muted">
                    {{t "projects.details.no-tasks"}}
                  </p>
                {{/each}}
              </div>
            </section>

            <section
              class="rounded-card border border-border bg-surface p-6 shadow-card"
            >
              <h2 class="font-semibold text-content">
                {{t "projects.details.members"}}
              </h2>

              <div class="mt-4 divide-y divide-border">
                {{#each details.members as |member|}}
                  <article
                    class="flex items-center gap-3 py-4"
                    data-test-details-member={{member.id}}
                  >
                    <div
                      class="flex-center size-10 shrink-0 rounded-full bg-surface-hover text-brand"
                    >
                      <Icon @name="user" @size="sm" />
                    </div>

                    <div class="min-w-0">
                      <p class="break-words text-sm font-medium text-content">
                        {{member.name}}
                      </p>

                      <p class="break-all text-xs text-muted">
                        {{member.email}}
                      </p>
                    </div>
                  </article>
                {{else}}
                  <p class="py-6 text-center text-sm text-muted">
                    {{t "projects.details.no-members"}}
                  </p>
                {{/each}}
              </div>
            </section>
          </div>

          <section
            class="mt-6 rounded-card border border-border bg-surface p-6 shadow-card"
          >
            <h2 class="font-semibold text-content">
              {{t "projects.details.activity"}}
            </h2>

            <div class="mt-4 divide-y divide-border">
              {{#each details.activities as |item|}}
                <article
                  class="flex items-start gap-3 py-4"
                  data-test-details-activity={{item.activity.id}}
                >
                  <Icon @name="bell" @size="sm" class="text-brand" />

                  <div class="min-w-0">
                    <p class="text-sm font-medium text-content">
                      {{t
                        item.actionKey
                        user=(if
                          item.userName
                          item.userName
                          (t "dashboard.unknown-user")
                        )
                        entity=(if
                          item.entityName
                          item.entityName
                          (t "dashboard.unknown-entity")
                        )
                      }}
                    </p>

                    <p class="mt-1 text-xs text-muted">
                      {{t item.entityTypeKey}}
                      ·
                      {{formatDate item.createdAt}}
                    </p>
                  </div>
                </article>
              {{else}}
                <p class="py-6 text-center text-sm text-muted">
                  {{t "dashboard.no-recent-activity"}}
                </p>
              {{/each}}
            </div>
          </section>
        </div>
      {{else}}
        <div
          class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
          role="alert"
          data-test-project-details-error
        >
          <p class="font-semibold text-danger">
            {{t @model.errorKey}}
          </p>
        </div>
      {{/if}}
    {{/let}}
  </section>
</template>;

export default ProjectDetailsPage;
