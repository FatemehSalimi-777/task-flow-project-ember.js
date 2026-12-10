import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import type { TaskStatusSummary } from 'taskflow/types/dashboard';

interface TaskStatusChartSignature {
  Args: {
    items: TaskStatusSummary[];
  };
}

const TaskStatusChart: TOC<TaskStatusChartSignature> = <template>
  <section
    class="rounded-card border border-border bg-surface p-6 shadow-card"
    data-test-task-status-chart
  >
    <div class="flex items-center justify-between">
      <h2 class="font-semibold text-content">
        {{t "dashboard.task-status"}}
      </h2>

      <span class="text-xs text-muted">
        {{t "nav.tasks"}}
      </span>
    </div>

    <div class="mt-6 flex flex-col gap-5">
      {{#each @items as |item|}}
        <div data-test-task-status={{item.status}}>
          <div class="mb-2 flex items-center justify-between gap-3">
            <p class="text-sm font-medium text-content">
              {{t item.labelKey}}
            </p>

            <span
              class="text-sm font-semibold text-content"
              data-test-status-count
            >
              {{item.count}}
            </span>
          </div>

          <progress
            class="h-2 w-full {{item.colorClass}}"
            value={{item.percentage}}
            max="100"
            aria-label={{t item.labelKey}}
          ></progress>

          <p class="mt-1 text-end text-xs text-muted">
            {{item.percentage}}%
          </p>
        </div>
      {{/each}}
    </div>
  </section>
</template>;

export default TaskStatusChart;
