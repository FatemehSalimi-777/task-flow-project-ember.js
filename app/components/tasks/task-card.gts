import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t, formatDate } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';
import Button from 'taskflow/components/ui/button';

import type { TaskStatus } from 'taskflow/types/entities';
import type { TaskListItem } from 'taskflow/types/tasks';

interface TaskCardSignature {
  Args: {
    item: TaskListItem;
    canEdit: boolean;
    editDisabled: boolean;
    onEdit: (item: TaskListItem) => void;
    canDelete: boolean;
    deleteDisabled: boolean;
    onDelete: (item: TaskListItem) => void;
    onAssign: (item: TaskListItem) => void;
    onWorkflow: (item: TaskListItem) => void;
  };
}

const STATUS_CLASSES: Record<TaskStatus, string> = {
  todo: 'bg-surface-hover text-muted',
  'in-progress': 'bg-info-soft text-info',
  review: 'bg-warning-soft text-warning',
  completed: 'bg-success-soft text-success',
};

function statusClass(status: TaskStatus): string {
  return STATUS_CLASSES[status];
}

const TaskCard: TOC<TaskCardSignature> = <template>
  <article
    class="flex min-w-0 flex-col rounded-card border border-border bg-surface p-5 shadow-card"
    data-test-task-card={{@item.task.id}}
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex-center size-10 rounded-card bg-surface-hover text-brand">
        <Icon @name="list-checks" @size="lg" />
      </div>

      <span
        class="rounded-full px-3 py-1 text-xs font-medium
          {{statusClass @item.task.status}}"
        data-test-task-status
      >
        {{t @item.statusKey}}
      </span>
    </div>

    <h2
      class="mt-4 break-words text-lg font-semibold text-content"
      data-test-task-title
    >
      {{@item.task.title}}
    </h2>

    <div class="mt-2 flex items-center gap-2 text-sm text-muted">
      <Icon @name="folder" @size="sm" />

      <span data-test-task-project>
        {{#if @item.projectName}}
          {{@item.projectName}}
        {{else}}
          {{t "tasks.unknown-project"}}
        {{/if}}
      </span>
    </div>

    <p class="mt-3 line-clamp-3 break-words text-sm text-muted">
      {{#if @item.task.description}}
        {{@item.task.description}}
      {{else}}
        {{t "tasks.no-description"}}
      {{/if}}
    </p>

    <div class="mt-5 flex items-center justify-between gap-3">
      <span class="text-sm text-muted">
        {{t "projects.priority"}}
      </span>

      <span
        class="rounded-full bg-surface-hover px-3 py-1 text-xs font-medium text-content"
        data-test-task-priority
      >
        {{t @item.priorityKey}}
      </span>
    </div>

    {{#if @item.task.tags.length}}
      <div class="mt-4 flex flex-wrap gap-2">
        {{#each @item.task.tags as |tag|}}
          <span
            class="max-w-full break-all rounded-full border border-border px-2.5 py-1 text-xs text-muted"
            data-test-task-tag
          >
            {{tag}}
          </span>
        {{/each}}
      </div>
    {{/if}}

    <div class="min-h-5 flex-1"></div>

    <div
      class="flex flex-col gap-3 border-t border-border pt-4 text-sm text-muted"
    >
      <div class="flex items-center gap-2">
        <Icon @name="user" @size="sm" />

        <span data-test-task-assignee>
          {{#if @item.assigneeName}}
            {{@item.assigneeName}}
          {{else if @item.task.assigneeId}}
            {{t "tasks.unknown-assignee"}}
          {{else}}
            {{t "tasks.unassigned"}}
          {{/if}}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <Icon @name="calendar" @size="sm" />

        {{#if @item.dueDate}}
          <time datetime={{@item.task.dueDate}} data-test-task-due-date>
            {{formatDate @item.dueDate}}
          </time>
        {{else}}
          <span>{{t "tasks.no-deadline"}}</span>
        {{/if}}
      </div>

      <div class="flex items-center gap-2">
        <Icon @name="info" @size="sm" />

        <span>
          {{t "tasks.estimated-hours" count=@item.task.estimatedHours}}
        </span>
      </div>
    </div>
    <LinkTo
      @route="task-details"
      @model={{@item.task.id}}
      class="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-view-task={{@item.task.id}}
    >
      <Icon @name="list-checks" @size="sm" />
      {{t "tasks.details.view"}}
    </LinkTo>

    {{#if @canEdit}}
      <div
        class="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4"
      >
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{@editDisabled}}
          @onClick={{fn @onWorkflow @item}}
          data-test-task-workflow={{@item.task.id}}
        >
          <Icon @name="list-checks" @size="sm" />
          {{t "tasks.workflow.action"}}
        </Button>
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{@editDisabled}}
          @onClick={{fn @onAssign @item}}
          data-test-assign-task={{@item.task.id}}
        >
          <Icon @name="user" @size="sm" />
          {{t "tasks.assign.action"}}
        </Button>
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{@editDisabled}}
          @onClick={{fn @onEdit @item}}
          data-test-edit-task={{@item.task.id}}
        >
          <Icon @name="pencil" @size="sm" />
          {{t "common.edit"}}
        </Button>

        {{#if @canDelete}}
          <Button
            @variant="danger"
            @size="sm"
            @disabled={{@deleteDisabled}}
            @onClick={{fn @onDelete @item}}
            data-test-delete-task={{@item.task.id}}
          >
            <Icon @name="trash-2" @size="sm" />
            {{t "common.delete"}}
          </Button>
        {{/if}}
      </div>
    {{/if}}
  </article>
</template>;

export default TaskCard;
