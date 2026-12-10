import type { TOC } from '@ember/component/template-only';
import { formatDate } from 'ember-intl';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { IconName } from 'taskflow/constants/icons';
import type { DashboardTask } from 'taskflow/types/dashboard';

interface DashboardTaskListSignature {
  Args: {
    titleKey: string;
    icon: IconName;
    tasks: DashboardTask[];
    emptyKey: string;
    testId: string;
  };
}

const DashboardTaskList: TOC<DashboardTaskListSignature> = <template>
  <section
    class="rounded-card border border-border bg-surface p-6 shadow-card"
    data-test-task-list={{@testId}}
  >
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-semibold text-content">
        {{t @titleKey}}
      </h2>

      <Icon @name={{@icon}} class="text-brand" />
    </div>

    <div class="mt-5 flex flex-col divide-y divide-border">
      {{#each @tasks as |item|}}
        <article
          class="py-4 first:pt-0 last:pb-0"
          data-test-task-item={{item.task.id}}
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <LinkTo
                @route="tasks"
                class="font-medium text-content hover:text-brand"
              >
                {{item.task.title}}
              </LinkTo>

              <p class="mt-1 text-xs text-muted">
                {{#if item.projectName}}
                  {{item.projectName}}
                {{else}}
                  {{t "dashboard.unknown-project"}}
                {{/if}}
              </p>
            </div>

            <span
              class="shrink-0 rounded-full bg-surface-hover px-2 py-1 text-xs text-muted"
            >
              {{t item.statusLabelKey}}
            </span>
          </div>

          {{#if item.dueDate}}
            <p class="mt-2 text-xs text-muted">
              {{t "dashboard.due-date"}}:

              <time datetime={{item.task.dueDate}}>
                {{formatDate item.dueDate}}
              </time>
            </p>
          {{/if}}
        </article>
      {{else}}
        <p class="py-8 text-center text-sm text-muted">
          {{t @emptyKey}}
        </p>
      {{/each}}
    </div>
  </section>
</template>;

export default DashboardTaskList;
