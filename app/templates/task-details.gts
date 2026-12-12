import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t, formatDate } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { TaskDetailsModel } from 'taskflow/types/task-details';

interface TaskDetailsSignature {
  Args: {
    model: TaskDetailsModel;
  };
}

const TaskDetailsPage: TOC<TaskDetailsSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <LinkTo
      @route="tasks"
      class="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-task-details-back
    >
      <Icon @name="list-checks" @size="sm" />
      {{t "tasks.details.back"}}
    </LinkTo>

    {{#let @model.details as |details|}}
      {{#if details}}
        <div class="mt-5" data-test-task-details>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0">
              <h1
                class="break-words text-page-title font-bold text-content"
                data-test-page-title
                data-test-task-details-title
              >
                {{details.task.title}}
              </h1>

              <div class="mt-2 flex items-center gap-2 text-sm text-muted">
                <Icon @name="folder" @size="sm" />

                {{#if details.project}}
                  <LinkTo
                    @route="project-details"
                    @model={{details.project.id}}
                    class="font-medium text-brand hover:underline"
                    data-test-task-details-project
                  >
                    {{details.project.name}}
                  </LinkTo>
                {{else}}
                  {{t "tasks.unknown-project"}}
                {{/if}}
              </div>
            </div>

            <span
              class="rounded-full bg-surface-hover px-3 py-1 text-sm font-medium text-content"
              data-test-task-details-status
            >
              {{t details.statusKey}}
            </span>
          </div>

          <div class="mt-6 grid gap-6 xl:grid-cols-3">
            <div class="flex min-w-0 flex-col gap-6 xl:col-span-2">

              {{! Description }}
              <section
                class="rounded-card border border-border bg-surface p-6 shadow-card"
              >
                <h2 class="font-semibold text-content">
                  {{t "tasks.details.description"}}
                </h2>

                <p
                  class="mt-4 whitespace-pre-wrap break-words text-sm text-content"
                  data-test-task-details-description
                >
                  {{#if details.task.description}}
                    {{details.task.description}}
                  {{else}}
                    {{t "tasks.no-description"}}
                  {{/if}}
                </p>

                {{#if details.task.tags.length}}
                  <div class="mt-5 flex flex-wrap gap-2">
                    {{#each details.task.tags as |tag|}}
                      <span
                        class="break-all rounded-full border border-border px-3 py-1 text-xs text-muted"
                        data-test-task-details-tag
                      >
                        {{tag}}
                      </span>
                    {{/each}}
                  </div>
                {{/if}}
              </section>

              {{! Comments }}
              <section
                class="rounded-card border border-border bg-surface p-6 shadow-card"
                data-test-task-details-comments
              >
                <div class="flex items-center justify-between gap-3">
                  <h2 class="font-semibold text-content">
                    {{t "tasks.details.comments"}}
                  </h2>

                  <span
                    class="rounded-full bg-surface-hover px-3 py-1 text-xs text-muted"
                    data-test-task-details-comment-count
                  >
                    {{details.comments.length}}
                  </span>
                </div>

                <div class="mt-4 divide-y divide-border">
                  {{#each details.comments key="comment.id" as |item|}}
                    <article
                      class="flex items-start gap-3 py-4"
                      data-test-task-details-comment={{item.comment.id}}
                    >
                      <div
                        class="flex-center size-9 shrink-0 rounded-full bg-surface-hover text-brand"
                      >
                        <Icon @name="user" @size="sm" />
                      </div>

                      <div class="min-w-0 flex-1">
                        <div
                          class="flex flex-wrap items-center justify-between gap-2"
                        >
                          <p class="text-sm font-semibold text-content">
                            {{#if item.authorName}}
                              {{item.authorName}}
                            {{else}}
                              {{t "dashboard.unknown-user"}}
                            {{/if}}
                          </p>

                          <time
                            class="text-xs text-muted"
                            datetime={{item.comment.createdAt}}
                          >
                            {{formatDate item.createdAt}}
                          </time>
                        </div>

                        <p
                          class="mt-2 whitespace-pre-wrap break-words text-sm text-content"
                          data-test-task-comment-body
                        >
                          {{item.comment.body}}
                        </p>
                      </div>
                    </article>
                  {{else}}
                    <p
                      class="py-6 text-center text-sm text-muted"
                      data-test-task-comments-empty
                    >
                      {{t "tasks.details.no-comments"}}
                    </p>
                  {{/each}}
                </div>
              </section>

              {{! Activity History }}
              <section
                class="rounded-card border border-border bg-surface p-6 shadow-card"
              >
                <h2 class="font-semibold text-content">
                  {{t "projects.details.activity"}}
                </h2>

                <div class="mt-4 divide-y divide-border">
                  {{#each details.activities key="activity.id" as |item|}}
                    <article
                      class="flex items-start gap-3 py-4"
                      data-test-task-details-activity={{item.activity.id}}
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
                            entity=(t item.entityTypeKey)
                          }}
                        </p>

                        <time
                          class="mt-1 block text-xs text-muted"
                          datetime={{item.activity.createdAt}}
                        >
                          {{formatDate item.createdAt}}
                        </time>
                      </div>
                    </article>
                  {{else}}
                    <p class="py-6 text-center text-sm text-muted">
                      {{t "tasks.details.no-activity"}}
                    </p>
                  {{/each}}
                </div>
              </section>
            </div>

            {{! Task Overview }}
            <section
              class="self-start rounded-card border border-border bg-surface p-6 shadow-card"
            >
              <h2 class="font-semibold text-content">
                {{t "tasks.details.overview"}}
              </h2>

              <dl class="mt-5 divide-y divide-border">
                <div class="flex flex-wrap justify-between gap-2 py-3">
                  <dt class="text-sm text-muted">
                    {{t "projects.status"}}
                  </dt>

                  <dd class="text-sm font-medium text-content">
                    {{t details.statusKey}}
                  </dd>
                </div>

                <div class="flex flex-wrap justify-between gap-2 py-3">
                  <dt class="text-sm text-muted">
                    {{t "projects.priority"}}
                  </dt>

                  <dd
                    class="text-sm font-medium text-content"
                    data-test-task-details-priority
                  >
                    {{t details.priorityKey}}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "tasks.assignee-filter"}}
                  </dt>

                  <dd
                    class="mt-2 break-words text-sm font-medium text-content"
                    data-test-task-details-assignee
                  >
                    {{#if details.assignee}}
                      {{details.assignee.name}}
                    {{else if details.task.assigneeId}}
                      {{t "tasks.unknown-assignee"}}
                    {{else}}
                      {{t "tasks.unassigned"}}
                    {{/if}}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "tasks.details.reporter"}}
                  </dt>

                  <dd
                    class="mt-2 break-words text-sm font-medium text-content"
                    data-test-task-details-reporter
                  >
                    {{#if details.reporter}}
                      {{details.reporter.name}}
                    {{else}}
                      {{t "dashboard.unknown-user"}}
                    {{/if}}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "projects.create.due-date"}}
                  </dt>

                  <dd
                    class="mt-2 text-sm font-medium text-content"
                    data-test-task-details-due-date
                  >
                    {{#if details.dueDate}}
                      {{formatDate details.dueDate}}
                    {{else}}
                      {{t "tasks.no-deadline"}}
                    {{/if}}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "tasks.create.estimated-hours"}}
                  </dt>

                  <dd
                    class="mt-2 text-sm font-medium text-content"
                    data-test-task-details-hours
                  >
                    {{t
                      "tasks.estimated-hours"
                      count=details.task.estimatedHours
                    }}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "projects.details.created-at"}}
                  </dt>

                  <dd class="mt-2 text-sm font-medium text-content">
                    {{formatDate details.createdAt}}
                  </dd>
                </div>

                <div class="py-4">
                  <dt class="text-sm text-muted">
                    {{t "projects.details.updated-at"}}
                  </dt>

                  <dd class="mt-2 text-sm font-medium text-content">
                    {{formatDate details.updatedAt}}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      {{else}}
        <div
          class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
          role="alert"
          data-test-task-details-error
        >
          <p class="font-semibold text-danger">
            {{t @model.errorKey}}
          </p>
        </div>
      {{/if}}
    {{/let}}
  </section>
</template>;

export default TaskDetailsPage;
