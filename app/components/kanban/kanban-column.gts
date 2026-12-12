import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';
import KanbanCard from 'taskflow/components/kanban/kanban-card';

import type { KanbanColumn } from 'taskflow/types/kanban';

interface KanbanColumnSignature {
  Args: {
    column: KanbanColumn;
  };
}

const KanbanColumnComponent: TOC<KanbanColumnSignature> = <template>
  <section
    class="flex min-h-80 min-w-0 flex-col rounded-card border border-border bg-background"
    data-test-kanban-column={{@column.status}}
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
        <KanbanCard @item={{item}} />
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
