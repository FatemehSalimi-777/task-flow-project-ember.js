import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';

import Input from 'taskflow/components/ui/input';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import TaskCard from 'taskflow/components/tasks/task-card';
import TaskCreate from 'taskflow/components/tasks/task-create';

import TaskEdit from 'taskflow/components/tasks/task-edit';
import TaskDelete from 'taskflow/components/tasks/task-delete';
import TaskAssign from 'taskflow/components/tasks/task-assign';
import TaskWorkflow from 'taskflow/components/tasks/task-workflow';

import type SessionService from 'taskflow/services/session';
import {
  canPerformTaskActionInProject,
  type TaskAction,
} from 'taskflow/utils/task-permissions';

import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  type TasksModel,
  type TaskListItem,
} from 'taskflow/types/tasks';

interface TaskListSignature {
  Args: {
    model: TasksModel;
  };
}

export default class TaskList extends Component<TaskListSignature> {
  @service declare intl: IntlService;
  @service declare session: SessionService;

  @tracked search = '';
  @tracked projectId = '';
  @tracked status = '';
  @tracked priority = '';
  @tracked assignee = '';
  @tracked creationState: {
    model: TasksModel;
    items: TaskListItem[];
  } | null = null;
  @tracked editingItem: TaskListItem | null = null;

  @tracked editSuccess = false;

  @tracked editState: {
    model: TasksModel;
    items: Map<string, TaskListItem>;
  } | null = null;

  @tracked deletingItem: TaskListItem | null = null;

  @tracked deleteSuccess = false;

  @tracked deletionState: {
    model: TasksModel;
    ids: Set<string>;
  } | null = null;

  @tracked assigningItem: TaskListItem | null = null;

  @tracked assignSuccess = false;

  @tracked workflowItem: TaskListItem | null = null;

  @tracked workflowSuccess = false;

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

  get statusOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-statuses'),
      },
      ...TASK_STATUSES.map((status) => ({
        value: status,
        label: this.intl.t(`dashboard.status.${status}`),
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

  get filteredTasks(): TaskListItem[] {
    const query = this.search.trim().toLowerCase();

    return this.allTasks.filter(({ task }) => {
      const searchableFields = [task.title, task.description, ...task.tags];

      const matchesSearch =
        !query ||
        searchableFields.some((value) => value.toLowerCase().includes(query));

      const matchesProject =
        !this.projectId || task.projectId === this.projectId;

      const matchesStatus = !this.status || task.status === this.status;

      const matchesPriority = !this.priority || task.priority === this.priority;

      const matchesAssignee =
        !this.assignee ||
        (this.assignee === 'me'
          ? task.assigneeId === this.session.user?.id
          : this.assignee === 'unassigned'
            ? task.assigneeId === null
            : this.assignee === `user:${task.assigneeId}`);

      return (
        matchesSearch &&
        matchesProject &&
        matchesStatus &&
        matchesPriority &&
        matchesAssignee
      );
    });
  }

  get hasFilters(): boolean {
    return Boolean(
      this.search ||
      this.projectId ||
      this.status ||
      this.priority ||
      this.assignee,
    );
  }

  get allTasks(): TaskListItem[] {
    const creationState = this.creationState;
    const editState = this.editState;
    const deletionState = this.deletionState;

    const existingIds = new Set(
      this.args.model.tasks.map((item) => item.task.id),
    );

    const createdItems =
      creationState?.model === this.args.model
        ? creationState.items.filter((item) => !existingIds.has(item.task.id))
        : [];

    const editedItems =
      editState?.model === this.args.model ? editState.items : null;

    const deletedIds =
      deletionState?.model === this.args.model
        ? deletionState.ids
        : new Set<string>();

    return [...this.args.model.tasks, ...createdItems]
      .map((item) => editedItems?.get(item.task.id) ?? item)
      .filter((item) => !deletedIds.has(item.task.id));
  }

  get isDeleting(): boolean {
    return this.deletingItem !== null;
  }

  get hasOpenTaskAction(): boolean {
    return (
      this.isEditing ||
      this.isDeleting ||
      this.isAssigning ||
      this.isUpdatingWorkflow
    );
  }

  get isAssigning(): boolean {
    return this.assigningItem !== null;
  }

  get isUpdatingWorkflow(): boolean {
    return this.workflowItem !== null;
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
  updateStatus(value: string): void {
    this.status = value;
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
    this.status = '';
    this.priority = '';
    this.assignee = '';
  }

  @action
  handleTaskCreated(item: TaskListItem): void {
    const previousItems =
      this.creationState?.model === this.args.model
        ? this.creationState.items
        : [];

    this.creationState = {
      model: this.args.model,
      items: [...previousItems, item],
    };
  }

  @action
  startDelete(item: TaskListItem): void {
    if (!this.canDeleteTask(item) || this.hasOpenTaskAction) {
      return;
    }

    this.deleteSuccess = false;
    this.editSuccess = false;
    this.deletingItem = item;
    this.assignSuccess = false;
    this.workflowSuccess = false;
  }

  @action
  cancelDelete(): void {
    this.deletingItem = null;
  }

  @action
  handleTaskDeleted(id: string): void {
    const previousIds =
      this.deletionState?.model === this.args.model
        ? this.deletionState.ids
        : [];

    const ids = new Set(previousIds);

    ids.add(id);

    this.deletionState = {
      model: this.args.model,
      ids,
    };

    this.deletingItem = null;
    this.deleteSuccess = true;
  }

  get isEditing(): boolean {
    return this.editingItem !== null;
  }
  @action
  canEditTask(item: TaskListItem): boolean {
    return this.canPerformItemAction(item, 'edit');
  }

  @action
  canDeleteTask(item: TaskListItem): boolean {
    return this.canPerformItemAction(item, 'delete');
  }

  @action
  startEdit(item: TaskListItem): void {
    if (!this.canEditTask(item) || this.hasOpenTaskAction) {
      return;
    }

    this.editSuccess = false;
    this.deleteSuccess = false;
    this.editingItem = item;
    this.assignSuccess = false;
    this.workflowSuccess = false;
  }

  @action
  cancelEdit(): void {
    this.editingItem = null;
  }
  private applyTaskUpdate(item: TaskListItem): void {
    const previousItems =
      this.editState?.model === this.args.model
        ? this.editState.items
        : undefined;

    const items = new Map<string, TaskListItem>(previousItems);

    items.set(item.task.id, item);

    this.editState = {
      model: this.args.model,
      items,
    };
  }

  @action
  handleTaskUpdated(item: TaskListItem): void {
    this.applyTaskUpdate(item);

    this.editingItem = null;
    this.editSuccess = true;
  }

  @action
  startAssign(item: TaskListItem): void {
    if (!this.canPerformItemAction(item, 'assign') || this.hasOpenTaskAction) {
      return;
    }

    this.assignSuccess = false;
    this.editSuccess = false;
    this.deleteSuccess = false;
    this.workflowSuccess = false;

    this.assigningItem = item;
  }

  @action
  cancelAssign(): void {
    this.assigningItem = null;
  }

  @action
  handleTaskAssigned(item: TaskListItem): void {
    this.applyTaskUpdate(item);

    this.assigningItem = null;
    this.assignSuccess = true;
  }

  @action
  startWorkflow(item: TaskListItem): void {
    if (
      !this.canPerformItemAction(item, 'workflow') ||
      this.hasOpenTaskAction
    ) {
      return;
    }

    this.editSuccess = false;
    this.deleteSuccess = false;
    this.assignSuccess = false;
    this.workflowSuccess = false;

    this.workflowItem = item;
  }

  @action
  cancelWorkflow(): void {
    this.workflowItem = null;
  }

  @action
  handleWorkflowUpdated(item: TaskListItem): void {
    this.applyTaskUpdate(item);

    this.workflowItem = null;
    this.workflowSuccess = true;
  }

  private canPerformItemAction(
    item: TaskListItem,
    operation: TaskAction,
  ): boolean {
    const project = this.args.model.projects.find(
      (project) => project.id === item.task.projectId,
    );

    return canPerformTaskActionInProject(
      this.session.user?.role,
      operation,
      project,
    );
  }

  <template>
    <div class="mt-6">
      <TaskCreate @model={{@model}} @onCreated={{this.handleTaskCreated}} />
      {{#if this.editSuccess}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-task-edit-success
        >
          {{t "tasks.edit.success"}}
        </p>
      {{/if}}

      {{#if this.editingItem}}
        <TaskEdit
          @item={{this.editingItem}}
          @model={{@model}}
          @onSaved={{this.handleTaskUpdated}}
          @onCancel={{this.cancelEdit}}
        />
      {{/if}}
      {{#if this.deleteSuccess}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-task-delete-success
        >
          {{t "tasks.delete.success"}}
        </p>
      {{/if}}

      {{#if this.deletingItem}}
        <TaskDelete
          @item={{this.deletingItem}}
          @onDeleted={{this.handleTaskDeleted}}
          @onCancel={{this.cancelDelete}}
        />
      {{/if}}
      {{#if this.assignSuccess}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-task-assign-success
        >
          {{t "tasks.assign.success"}}
        </p>
      {{/if}}

      {{#if this.assigningItem}}
        <TaskAssign
          @item={{this.assigningItem}}
          @model={{@model}}
          @onSaved={{this.handleTaskAssigned}}
          @onCancel={{this.cancelAssign}}
        />
      {{/if}}
      {{#if this.workflowSuccess}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-task-workflow-success
        >
          {{t "tasks.workflow.success"}}
        </p>
      {{/if}}

      {{#if this.workflowItem}}
        <TaskWorkflow
          @item={{this.workflowItem}}
          @model={{@model}}
          @onSaved={{this.handleWorkflowUpdated}}
          @onCancel={{this.cancelWorkflow}}
        />
      {{/if}}
      <div class="rounded-card border border-border bg-surface p-4">
        <Input
          @id="task-search"
          @type="search"
          @label={{t "common.search"}}
          @placeholder={{t "tasks.search-placeholder"}}
          @value={{this.search}}
          @onChange={{this.updateSearch}}
          data-test-task-search
        />

        <div class="mt-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            @id="task-project-filter"
            @label={{t "tasks.project-filter"}}
            @value={{this.projectId}}
            @options={{this.projectOptions}}
            @onChange={{this.updateProject}}
            data-test-task-project-filter
          />

          <Select
            @id="task-status-filter"
            @label={{t "projects.status"}}
            @value={{this.status}}
            @options={{this.statusOptions}}
            @onChange={{this.updateStatus}}
            data-test-task-status-filter
          />

          <Select
            @id="task-priority-filter"
            @label={{t "projects.priority"}}
            @value={{this.priority}}
            @options={{this.priorityOptions}}
            @onChange={{this.updatePriority}}
            data-test-task-priority-filter
          />

          <Select
            @id="task-assignee-filter"
            @label={{t "tasks.assignee-filter"}}
            @value={{this.assignee}}
            @options={{this.assigneeOptions}}
            @onChange={{this.updateAssignee}}
            data-test-task-assignee-filter
          />
        </div>
      </div>

      <div class="my-5 flex items-center justify-between gap-3">
        <p class="text-sm text-muted" data-test-task-count>
          {{t "tasks.result-count" count=this.filteredTasks.length}}
        </p>

        {{#if this.hasFilters}}
          <Button
            @variant="ghost"
            @size="sm"
            @onClick={{this.resetFilters}}
            data-test-reset-task-filters
          >
            <Icon @name="x" @size="sm" />
            {{t "common.reset"}}
          </Button>
        {{/if}}
      </div>

      {{#if this.filteredTasks.length}}
        <div
          class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
          data-test-task-list
        >
          {{#each this.filteredTasks key="task.id" as |item|}}
            <TaskCard
              @item={{item}}
              @canEdit={{this.canEditTask item}}
              @editDisabled={{this.hasOpenTaskAction}}
              @onEdit={{this.startEdit}}
              @canDelete={{this.canDeleteTask item}}
              @deleteDisabled={{this.hasOpenTaskAction}}
              @onDelete={{this.startDelete}}
              @onAssign={{this.startAssign}}
              @onWorkflow={{this.startWorkflow}}
            />
          {{/each}}
        </div>
      {{else}}
        <div
          class="flex-center min-h-64 flex-col gap-4 rounded-card border border-border bg-surface p-6 text-center"
          data-test-tasks-empty
        >
          <div
            class="flex-center size-14 rounded-full bg-surface-hover text-muted"
          >
            <Icon @name="list-checks" @size="xl" />
          </div>

          <h2 class="font-semibold text-content">
            {{t "tasks.empty-title"}}
          </h2>

          <p class="text-sm text-muted">
            {{#if this.hasFilters}}
              {{t "tasks.no-filter-results"}}
            {{else}}
              {{t "tasks.empty-description"}}
            {{/if}}
          </p>
        </div>
      {{/if}}
    </div>
  </template>
}
