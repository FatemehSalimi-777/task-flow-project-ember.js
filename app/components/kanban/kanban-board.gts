import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type SessionService from 'taskflow/services/session';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import KanbanColumnComponent from 'taskflow/components/kanban/kanban-column';

import { TASK_PRIORITIES, type TaskListItem } from 'taskflow/types/tasks';

import type { KanbanColumn, KanbanModel } from 'taskflow/types/kanban';

import { buildKanbanColumns } from 'taskflow/utils/kanban-columns';

interface KanbanBoardSignature {
  Args: {
    model: KanbanModel;
  };
}

export default class KanbanBoard extends Component<KanbanBoardSignature> {
  @service declare intl: IntlService;
  @service declare session: SessionService;

  @tracked search = '';
  @tracked projectId = '';
  @tracked priority = '';
  @tracked assignee = '';

  get projectOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-projects'),
      },

      ...this.args.model.projects.map((project) => ({
        value: project.id,
        label: project.name,
      })),
    ];
  }

  get priorityOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-priorities'),
      },

      ...TASK_PRIORITIES.map((priority) => ({
        value: priority,
        label: this.intl.t(`projects.priority.${priority}`),
      })),
    ];
  }

  get assigneeOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-assignees'),
      },
      {
        value: 'me',
        label: this.intl.t('tasks.my-tasks'),
      },
      {
        value: 'unassigned',
        label: this.intl.t('tasks.unassigned'),
      },

      ...this.args.model.users.map((user) => ({
        value: `user:${user.id}`,
        label: user.name,
      })),
    ];
  }

  get hasFilters(): boolean {
    return Boolean(
      this.search || this.projectId || this.priority || this.assignee,
    );
  }

  get filteredTasks(): TaskListItem[] {
    const query = this.search.trim().toLowerCase();
    const currentUserId = this.session.user?.id;

    return this.args.model.tasks.filter((item) => {
      const { task } = item;

      const searchableFields = [
        task.title,
        task.description,
        item.projectName ?? '',
        item.assigneeName ?? '',
        ...task.tags,
      ];

      const matchesSearch =
        !query ||
        searchableFields.some((value) => value.toLowerCase().includes(query));

      const matchesProject =
        !this.projectId || task.projectId === this.projectId;

      const matchesPriority = !this.priority || task.priority === this.priority;

      const matchesAssignee =
        !this.assignee ||
        (this.assignee === 'me'
          ? task.assigneeId === currentUserId
          : this.assignee === 'unassigned'
            ? task.assigneeId === null
            : this.assignee === `user:${task.assigneeId}`);

      return (
        matchesSearch && matchesProject && matchesPriority && matchesAssignee
      );
    });
  }

  get columns(): KanbanColumn[] {
    return buildKanbanColumns(this.filteredTasks);
  }

  @action
  updateSearch(value: string): void {
    this.search = value;
  }

  @action
  updateProject(value: string): void {
    this.projectId = value;
  }

  @action
  updatePriority(value: string): void {
    this.priority = value;
  }

  @action
  updateAssignee(value: string): void {
    this.assignee = value;
  }

  @action
  resetFilters(): void {
    this.search = '';
    this.projectId = '';
    this.priority = '';
    this.assignee = '';
  }

  <template>
    <div class="mt-6">
      <section
        class="rounded-card border border-border bg-surface p-4"
        data-test-kanban-filters
      >
        <Input
          @id="kanban-search"
          @type="search"
          @label={{t "common.search"}}
          @placeholder={{t "tasks.search-placeholder"}}
          @value={{this.search}}
          @onChange={{this.updateSearch}}
          data-test-kanban-search
        />

        <div class="mt-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Select
            @id="kanban-project-filter"
            @label={{t "tasks.project-filter"}}
            @value={{this.projectId}}
            @options={{this.projectOptions}}
            @onChange={{this.updateProject}}
            data-test-kanban-project-filter
          />

          <Select
            @id="kanban-priority-filter"
            @label={{t "projects.priority"}}
            @value={{this.priority}}
            @options={{this.priorityOptions}}
            @onChange={{this.updatePriority}}
            data-test-kanban-priority-filter
          />

          <Select
            @id="kanban-assignee-filter"
            @label={{t "tasks.assignee-filter"}}
            @value={{this.assignee}}
            @options={{this.assigneeOptions}}
            @onChange={{this.updateAssignee}}
            data-test-kanban-assignee-filter
          />
        </div>
      </section>

      <div class="my-5 flex items-center justify-between gap-3">
        <p class="text-sm text-muted" data-test-kanban-task-count>
          {{t "tasks.result-count" count=this.filteredTasks.length}}
        </p>

        {{#if this.hasFilters}}
          <Button
            @variant="ghost"
            @size="sm"
            @onClick={{this.resetFilters}}
            data-test-reset-kanban-filters
          >
            <Icon @name="x" @size="sm" />
            {{t "common.reset"}}
          </Button>
        {{/if}}
      </div>

      <div
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        data-test-kanban-board
      >
        {{#each this.columns key="status" as |column|}}
          <KanbanColumnComponent @column={{column}} />
        {{/each}}
      </div>
    </div>
  </template>
}
