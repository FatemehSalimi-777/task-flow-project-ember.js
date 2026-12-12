import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  type TaskListItem,
  type TasksModel,
} from 'taskflow/types/tasks';

import type { Project, UpdatePayload } from 'taskflow/types/entities';

import { getNextTaskPosition } from 'taskflow/utils/task-position';

import {
  canPerformTaskAction,
  isTaskProjectWritable,
} from 'taskflow/utils/task-permissions';

interface TaskWorkflowSignature {
  Args: {
    item: TaskListItem;
    model: TasksModel;
    onSaved: (item: TaskListItem) => void;
    onCancel: () => void;
  };
}

export default class TaskWorkflow extends Component<TaskWorkflowSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;

  @tracked draft: {
    item: TaskListItem;
    status: string;
    priority: string;
  } | null = null;

  @tracked isSaving = false;
  @tracked errorKey = '';

  get canUpdate(): boolean {
    return canPerformTaskAction(this.session.user?.role, 'workflow');
  }

  get isUnavailable(): boolean {
    return (
      !this.canUpdate || this.isSaving || !isTaskProjectWritable(this.project)
    );
  }

  get project(): Project | undefined {
    return this.args.model.projects.find(
      (project) => project.id === this.args.item.task.projectId,
    );
  }

  get statusOptions(): SelectOption[] {
    return TASK_STATUSES.map((status) => ({
      value: status,
      label: this.intl.t(`dashboard.status.${status}`),
    }));
  }

  get priorityOptions(): SelectOption[] {
    return TASK_PRIORITIES.map((priority) => ({
      value: priority,
      label: this.intl.t(`projects.priority.${priority}`),
    }));
  }

  get status(): string {
    return this.draft?.item === this.args.item
      ? this.draft.status
      : this.args.item.task.status;
  }

  get priority(): string {
    return this.draft?.item === this.args.item
      ? this.draft.priority
      : this.args.item.task.priority;
  }

  get hasChanges(): boolean {
    const task = this.args.item.task;

    return this.status !== task.status || this.priority !== task.priority;
  }

  get isSaveDisabled(): boolean {
    return this.isUnavailable || !this.hasChanges;
  }

  get isCompleteDisabled(): boolean {
    return this.isUnavailable || this.status === 'completed';
  }

  private updateDraft(status: string, priority: string): void {
    this.draft = {
      item: this.args.item,
      status,
      priority,
    };

    this.errorKey = '';
  }

  @action
  updateStatus(value: string): void {
    if (this.isUnavailable) {
      return;
    }

    this.updateDraft(value, this.priority);
  }

  @action
  updatePriority(value: string): void {
    if (this.isUnavailable) {
      return;
    }

    this.updateDraft(this.status, value);
  }

  @action
  markCompleted(): void {
    if (!this.isCompleteDisabled) {
      this.updateDraft('completed', this.priority);
    }
  }

  @action
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async save(): Promise<void> {
    const editorId = this.session.user?.id;

    if (!editorId || this.isSaveDisabled) {
      return;
    }

    this.errorKey = '';

    const original = this.args.item.task;

    const status = TASK_STATUSES.find((value) => value === this.status);

    const priority = TASK_PRIORITIES.find((value) => value === this.priority);

    if (!status || !priority) {
      this.errorKey = 'tasks.create.invalid-selection';
      return;
    }

    this.isSaving = true;

    let savedItem: TaskListItem | null = null;

    try {
      const [tasks, projects, users] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
        this.api.findAll('users'),
      ]);

      if (
        !this.canUpdate ||
        this.session.user?.id !== editorId ||
        this.isDestroying ||
        this.isDestroyed
      ) {
        return;
      }

      const current = tasks.find((task) => task.id === original.id);

      if (!current) {
        this.errorKey = 'tasks.edit.not-found';
        return;
      }

      if (
        current.updatedAt !== original.updatedAt ||
        current.projectId !== original.projectId
      ) {
        this.errorKey = 'tasks.edit.conflict';
        return;
      }

      const project = projects.find((item) => item.id === current.projectId);

      if (!isTaskProjectWritable(project)) {
        this.errorKey = 'tasks.edit.unavailable-project';
        return;
      }

      const payload: UpdatePayload<'tasks'> = {
        updatedAt: new Date().toISOString(),
      };

      if (status !== current.status) {
        payload.status = status;

        payload.position = getNextTaskPosition(
          tasks,
          current.projectId,
          status,
          current.id,
        );
      }

      if (priority !== current.priority) {
        payload.priority = priority;
      }

      // Avoid unnecessary PATCH requests.
      if (!payload.status && !payload.priority) {
        return;
      }

      const updatedTask = await this.api.updateRecord(
        'tasks',
        current.id,
        payload,
      );

      savedItem = {
        task: updatedTask,

        projectName: project.name,

        assigneeName:
          users.find((user) => user.id === updatedTask.assigneeId)?.name ??
          null,

        dueDate: updatedTask.dueDate
          ? new Date(`${updatedTask.dueDate}T12:00:00`)
          : null,

        statusKey: `dashboard.status.${updatedTask.status}`,

        priorityKey: `projects.priority.${updatedTask.priority}`,
      };
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.errorKey = 'tasks.workflow.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (
      savedItem &&
      this.canUpdate &&
      this.session.user?.id === editorId &&
      !this.isDestroying &&
      !this.isDestroyed
    ) {
      this.args.onSaved(savedItem);
    }
  }

  <template>
    <section
      class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
      data-test-task-workflow-form
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <Icon @name="list-checks" @size="lg" class="text-brand" />

          <h2 class="text-lg font-semibold text-content">
            {{t "tasks.workflow.title"}}
          </h2>
        </div>

        <Button
          @variant="ghost"
          @size="sm"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
          aria-label={{t "common.cancel"}}
          data-test-task-workflow-cancel
        >
          <Icon @name="x" @size="sm" />
        </Button>
      </div>

      <p class="mt-4 break-words font-medium text-content">
        {{@item.task.title}}
      </p>

      <p class="mt-1 text-sm text-muted">
        {{@item.projectName}}
      </p>

      {{#if this.errorKey}}
        <div
          class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-task-workflow-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}

      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <Select
          @id="task-workflow-status"
          @label={{t "projects.status"}}
          @value={{this.status}}
          @options={{this.statusOptions}}
          @onChange={{this.updateStatus}}
          @disabled={{this.isUnavailable}}
          data-test-task-workflow-status
        />

        <Select
          @id="task-workflow-priority"
          @label={{t "projects.priority"}}
          @value={{this.priority}}
          @options={{this.priorityOptions}}
          @onChange={{this.updatePriority}}
          @disabled={{this.isUnavailable}}
          data-test-task-workflow-priority
        />
      </div>

      <div class="mt-4">
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{this.isCompleteDisabled}}
          @onClick={{this.markCompleted}}
          data-test-task-mark-completed
        >
          <Icon @name="check" @size="sm" />

          {{t "tasks.workflow.mark-completed"}}
        </Button>

        <p class="mt-2 text-xs text-muted">
          {{t "tasks.workflow.hint"}}
        </p>
      </div>

      <div
        class="mt-5 flex flex-wrap justify-end gap-3 border-t border-border pt-5"
      >
        <Button
          @variant="outline"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
        >
          {{t "common.cancel"}}
        </Button>

        <Button
          @loading={{this.isSaving}}
          @disabled={{this.isSaveDisabled}}
          @onClick={{this.save}}
          data-test-task-workflow-submit
        >
          {{t "common.save"}}
        </Button>
      </div>
    </section>
  </template>
}
