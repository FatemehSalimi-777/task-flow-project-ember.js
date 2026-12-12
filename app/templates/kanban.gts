import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t, formatDate } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { KanbanModel } from 'taskflow/types/kanban';

interface KanbanSignature {
  Args: {
    model: KanbanModel | null;
  };
}

const KanbanPage: TOC<KanbanSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-page-title font-bold text-content" data-test-page-title>
          {{t "nav.kanban"}}
        </h1>

        <p class="mt-1 text-muted">
          {{t "kanban.description"}}
        </p>
      </div>

      <LinkTo
        @route="tasks"
        class="inline-flex min-h-10 items-center gap-2 rounded-button border border-border px-4 py-2 text-sm font-medium text-content hover:bg-surface-hover"
        data-test-kanban-task-list
      >
        <Icon @name="list-checks" @size="sm" />
        {{t "nav.tasks"}}
      </LinkTo>
    </div>

    {{#if @model}}
      <div class="my-5">
        <p class="text-sm text-muted" data-test-kanban-task-count>
          {{t "tasks.result-count" count=@model.tasks.length}}
        </p>
      </div>

      <div
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        data-test-kanban-board
      >
        {{#each @model.columns key="status" as |column|}}
          <section
            class="flex min-h-80 min-w-0 flex-col rounded-card border border-border bg-background"
            data-test-kanban-column={{column.status}}
          >
            <header
              class="flex items-center justify-between gap-2 border-b border-border p-4"
            >
              <h2
                class="text-sm font-semibold text-content"
                data-test-kanban-column-title
              >
                {{t column.statusKey}}
              </h2>

              <span
                class="rounded-full bg-surface-hover px-2.5 py-1 text-xs font-medium text-muted"
                data-test-kanban-column-count
              >
                {{column.tasks.length}}
              </span>
            </header>

            <div class="flex flex-1 flex-col gap-3 p-3">
              {{#each column.tasks key="task.id" as |item|}}
                <article
                  class="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
                  data-test-kanban-card={{item.task.id}}
                >
                  <p
                    class="break-words text-xs text-muted"
                    data-test-kanban-card-project
                  >
                    {{#if item.projectName}}
                      {{item.projectName}}
                    {{else}}
                      {{t "tasks.unknown-project"}}
                    {{/if}}
                  </p>

                  <h3
                    class="mt-2 break-words text-sm font-semibold text-content"
                  >
                    <LinkTo
                      @route="task-details"
                      @model={{item.task.id}}
                      class="hover:text-brand hover:underline"
                      data-test-kanban-card-title
                    >
                      {{item.task.title}}
                    </LinkTo>
                  </h3>

                  <div class="mt-3">
                    <span
                      class="rounded-full bg-surface-hover px-2.5 py-1 text-xs font-medium text-content"
                      data-test-kanban-card-priority
                    >
                      {{t item.priorityKey}}
                    </span>
                  </div>

                  {{#if item.task.tags.length}}
                    <div class="mt-3 flex flex-wrap gap-1">
                      {{#each item.task.tags as |tag|}}
                        <span
                          class="break-all rounded-full border border-border px-2 py-1 text-xs text-muted"
                          data-test-kanban-card-tag
                        >
                          {{tag}}
                        </span>
                      {{/each}}
                    </div>
                  {{/if}}

                  <div
                    class="mt-4 flex flex-col gap-3 border-t border-border pt-3"
                  >
                    <div class="flex items-center gap-2 text-xs text-muted">
                      <Icon @name="user" @size="sm" />

                      <span
                        class="min-w-0 break-words"
                        data-test-kanban-card-assignee
                      >
                        {{#if item.assigneeName}}
                          {{item.assigneeName}}
                        {{else if item.task.assigneeId}}
                          {{t "tasks.unknown-assignee"}}
                        {{else}}
                          {{t "tasks.unassigned"}}
                        {{/if}}
                      </span>
                    </div>

                    {{#if item.dueDate}}
                      <div
                        class="flex items-center gap-2 text-xs text-muted"
                        data-test-kanban-card-due-date
                      >
                        <Icon @name="calendar" @size="sm" />
                        {{formatDate item.dueDate}}
                      </div>
                    {{/if}}
                  </div>
                </article>
              {{else}}
                <div
                  class="flex-center min-h-32 flex-col gap-2 rounded-card border border-dashed border-border p-4 text-center"
                  data-test-kanban-column-empty={{column.status}}
                >
                  <Icon @name="list-checks" class="text-muted" />

                  <p class="text-xs text-muted">
                    {{t "kanban.empty-column"}}
                  </p>
                </div>
              {{/each}}
            </div>
          </section>
        {{/each}}
      </div>
    {{else}}
      <div
        class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-kanban-error
      >
        <p class="font-medium text-danger">
          {{t "kanban.load-error"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default KanbanPage;
