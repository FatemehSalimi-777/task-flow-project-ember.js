import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import TaskList from 'taskflow/components/tasks/task-list';
import Icon from 'taskflow/components/ui/icon';

import type { TasksModel } from 'taskflow/types/tasks';

interface TasksSignature {
  Args: {
    model: TasksModel | null;
  };
}

const TasksPage: TOC<TasksSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <div>
      <h1 class="text-page-title font-bold text-content" data-test-page-title>
        {{t "nav.tasks"}}
      </h1>

      <p class="mt-1 text-muted">
        {{t "tasks.description"}}
      </p>
    </div>

    {{#if @model}}
      <TaskList @model={{@model}} />
    {{else}}
      <div
        class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-tasks-error
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="info" @size="lg" />

          <p class="font-semibold">
            {{t "tasks.load-error"}}
          </p>
        </div>

        <p class="mt-3 text-sm text-content">
          {{t "dashboard.retry-message"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default TasksPage;
