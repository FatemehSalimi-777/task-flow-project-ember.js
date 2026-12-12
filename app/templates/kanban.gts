import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';
import KanbanBoard from 'taskflow/components/kanban/kanban-board';

import type { KanbanModel } from 'taskflow/types/kanban';

interface KanbanSignature {
  Args: {
    model: KanbanModel | null;
  };
}

const KanbanPage: TOC<KanbanSignature> = <template>
  <section class="mx-auto w-full min-w-0 max-w-none">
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
      <KanbanBoard @model={{@model}} />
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
