import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t, formatDate } from 'ember-intl';
import { on } from '@ember/modifier';

import Icon from 'taskflow/components/ui/icon';

import type { TaskListItem } from 'taskflow/types/tasks';
import type { Priority } from 'taskflow/types/entities';

interface KanbanCardSignature {
  Args: {
    item: TaskListItem;
    canDrag: boolean;
    isDragging: boolean;
    onDragStart: (item: TaskListItem, event: DragEvent) => void;
    onDragEnd: () => void;
  };
}

const PRIORITY_CLASSES: Record<Priority, string> = {
  low: 'bg-surface-hover text-muted',
  medium: 'bg-info-soft text-info',
  high: 'bg-warning-soft text-warning',
  urgent: 'bg-danger-soft text-danger',
};

function getPriorityClasses(priority: Priority): string {
  return PRIORITY_CLASSES[priority];
}

const KanbanCard: TOC<KanbanCardSignature> = <template>
  <article
    class="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card transition-theme hover:border-muted
      {{if @canDrag 'cursor-grab active:cursor-grabbing'}}
      {{if @isDragging 'opacity-50'}}"
    draggable={{if @canDrag "true" "false"}}
    data-test-kanban-card={{@item.task.id}}
    data-test-kanban-dragging={{if @isDragging "true" "false"}}
    {{on "dragstart" (fn @onDragStart @item)}}
    {{on "dragend" @onDragEnd}}
  >
    <p class="break-words text-xs text-muted" data-test-kanban-card-project>
      {{#if @item.projectName}}
        {{@item.projectName}}
      {{else}}
        {{t "tasks.unknown-project"}}
      {{/if}}
    </p>

    <h3 class="mt-2 break-words text-sm font-semibold text-content">
      <LinkTo
        @route="task-details"
        @model={{@item.task.id}}
        class="hover:text-brand hover:underline"
        draggable="false"
        data-test-kanban-card-title
      >
        {{@item.task.title}}
      </LinkTo>
    </h3>

    <div class="mt-3">
      <span
        class="inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold [overflow-wrap:anywhere]
          {{getPriorityClasses @item.task.priority}}"
        data-test-kanban-card-priority
      >
        {{t @item.priorityKey}}
      </span>
    </div>

    {{#if @item.task.tags.length}}
      <div class="mt-3 flex flex-wrap gap-1">
        {{#each @item.task.tags as |tag|}}
          <span
            class="break-all rounded-full border border-border px-2 py-1 text-xs text-muted"
            data-test-kanban-card-tag
          >
            {{tag}}
          </span>
        {{/each}}
      </div>
    {{/if}}

    <div class="mt-4 flex flex-col gap-3 border-t border-border pt-3">
      <div class="flex items-center gap-2 text-xs text-muted">
        <Icon @name="user" @size="sm" />

        <span class="min-w-0 break-words" data-test-kanban-card-assignee>
          {{#if @item.assigneeName}}
            {{@item.assigneeName}}
          {{else if @item.task.assigneeId}}
            {{t "tasks.unknown-assignee"}}
          {{else}}
            {{t "tasks.unassigned"}}
          {{/if}}
        </span>
      </div>

      {{#if @item.dueDate}}
        <div
          class="flex items-center gap-2 text-xs text-muted"
          data-test-kanban-card-due-date
        >
          <Icon @name="calendar" @size="sm" />
          {{formatDate @item.dueDate}}
        </div>
      {{/if}}
    </div>
  </article>
</template>;

export default KanbanCard;
