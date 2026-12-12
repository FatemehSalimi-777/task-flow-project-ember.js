import type { TOC } from '@ember/component/template-only';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';
import KanbanCard from 'taskflow/components/kanban/kanban-card';

import type { TaskStatus } from 'taskflow/types/entities';
import type { KanbanColumn } from 'taskflow/types/kanban';
import type { TaskListItem } from 'taskflow/types/tasks';

interface KanbanColumnSignature {
  Args: {
    column: KanbanColumn;
    isDropTarget: boolean;

    canDragItem: (item: TaskListItem) => boolean;
    isDraggingItem: (item: TaskListItem) => boolean;

    onDragStart: (item: TaskListItem, event: DragEvent) => void;

    onDragEnd: () => void;

    onDragOver: (status: TaskStatus, event: DragEvent) => void;

    onDragLeave: (status: TaskStatus, event: DragEvent) => void;

    onDrop: (status: TaskStatus, event: DragEvent) => void;
  };
}

const KanbanColumnComponent: TOC<KanbanColumnSignature> = <template>
  <section
    class="flex min-h-80 min-w-0 flex-col rounded-card border transition-colors
      {{if
        @isDropTarget
        'border-brand bg-surface-hover'
        'border-border bg-background'
      }}"
    data-test-kanban-column={{@column.status}}
    data-test-kanban-drop-target={{if @isDropTarget "true" "false"}}
    {{on "dragover" (fn @onDragOver @column.status)}}
    {{on "dragleave" (fn @onDragLeave @column.status)}}
    {{on "drop" (fn @onDrop @column.status)}}
  >
    <header
      class="flex items-center justify-between gap-2 border-b border-border p-4"
    >
      <h2
        class="text-sm font-semibold text-content"
        data-test-kanban-column-title
      >
        {{t @column.statusKey}}
      </h2>

      <span
        class="rounded-full bg-surface-hover px-2.5 py-1 text-xs font-medium text-muted"
        data-test-kanban-column-count
      >
        {{@column.tasks.length}}
      </span>
    </header>

    <div class="flex flex-1 flex-col gap-3 p-3">
      {{#each @column.tasks key="task.id" as |item|}}
        <KanbanCard
          @item={{item}}
          @canDrag={{@canDragItem item}}
          @isDragging={{@isDraggingItem item}}
          @onDragStart={{@onDragStart}}
          @onDragEnd={{@onDragEnd}}
        />
      {{else}}
        <div
          class="flex-center min-h-32 flex-col gap-2 rounded-card border border-dashed border-border p-4 text-center"
          data-test-kanban-column-empty={{@column.status}}
        >
          <Icon @name="list-checks" class="text-muted" />

          <p class="text-xs text-muted">
            {{t "kanban.empty-column"}}
          </p>
        </div>
      {{/each}}
    </div>
  </section>
</template>;

export default KanbanColumnComponent;
