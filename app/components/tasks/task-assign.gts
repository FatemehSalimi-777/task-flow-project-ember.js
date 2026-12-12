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

import type { Project, User, UpdatePayload } from 'taskflow/types/entities';

import type { TasksModel, TaskListItem } from 'taskflow/types/tasks';

import {
  canPerformTaskAction,
  isTaskProjectWritable,
} from 'taskflow/utils/task-permissions';

interface TaskAssignSignature {
  Args: {
    item: TaskListItem;
    model: TasksModel;
    onSaved: (item: TaskListItem) => void;
    onCancel: () => void;
  };
}

function isEligibleUser(project: Project, user: User): boolean {
  return (
    user.active &&
    (project.memberIds.includes(user.id) || project.ownerId === user.id)
  );
}

export default class TaskAssign extends Component<TaskAssignSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;

  @tracked assigneeId = this.args.item.task.assigneeId ?? '';

  @tracked isSaving = false;
  @tracked errorKey = '';

  get canAssign(): boolean {
    return canPerformTaskAction(this.session.user?.role, 'assign');
  }

  get isSaveDisabled(): boolean {
    return (
      !this.canAssign ||
      this.isSaving ||
      !this.hasChanges ||
      !isTaskProjectWritable(this.project)
    );
  }

  get project(): Project | undefined {
    return this.args.model.projects.find(
      (project) => project.id === this.args.item.task.projectId,
    );
  }

  get assigneeOptions(): SelectOption[] {
    const project = this.project;

    const eligibleUsers = project
      ? this.args.model.users.filter((user) => isEligibleUser(project, user))
      : [];

    const options: SelectOption[] = [
      {
        value: '',
        label: this.intl.t('tasks.unassigned'),
      },

      ...eligibleUsers.map((user) => ({
        value: user.id,
        label: user.name,
      })),
    ];

    const currentId = this.args.item.task.assigneeId;

    // Display historical assignments that are no longer eligible.
    if (currentId && !options.some((option) => option.value === currentId)) {
      options.push({
        value: currentId,
        label:
          this.args.item.assigneeName ?? this.intl.t('tasks.unknown-assignee'),
        disabled: true,
      });
    }

    return options;
  }

  get hasChanges(): boolean {
    return this.assigneeId !== (this.args.item.task.assigneeId ?? '');
  }

  @action
  updateAssignee(value: string): void {
    if (this.isSaving) {
      return;
    }

    this.assigneeId = value;
    this.errorKey = '';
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

    const original = this.args.item.task;
    const assigneeId = this.assigneeId || null;

    this.isSaving = true;
    this.errorKey = '';

    let savedItem: TaskListItem | null = null;

    try {
      const [tasks, projects, users] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
        this.api.findAll('users'),
      ]);

      if (
        !this.canAssign ||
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

      const assignee = users.find((user) => user.id === assigneeId);

      if (assigneeId && (!assignee || !isEligibleUser(project, assignee))) {
        this.errorKey = 'tasks.create.invalid-assignee';
        return;
      }

      const payload: UpdatePayload<'tasks'> = {
        assigneeId,
        updatedAt: new Date().toISOString(),
      };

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
        this.errorKey = 'tasks.assign.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (
      savedItem &&
      this.canAssign &&
      this.session.user?.id === editorId &&
      !this.isDestroying &&
      !this.isDestroyed
    ) {
      this.args.onSaved(savedItem);
    }
  }

  <template>
    <section
      class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card"
      data-test-task-assign-form
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <Icon @name="user" @size="lg" class="text-brand" />

          <h2 class="text-lg font-semibold text-content">
            {{t "tasks.assign.title"}}
          </h2>
        </div>

        <Button
          @variant="ghost"
          @size="sm"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
          aria-label={{t "common.cancel"}}
          data-test-task-assign-cancel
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
          data-test-task-assign-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}

      <div class="mt-5">
        <Select
          @id="task-quick-assignee"
          @label={{t "tasks.assignee-filter"}}
          @hint={{t "tasks.assign.hint"}}
          @value={{this.assigneeId}}
          @options={{this.assigneeOptions}}
          @onChange={{this.updateAssignee}}
          @disabled={{this.isSaving}}
          data-test-task-quick-assignee
        />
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
          data-test-task-assign-submit
        >
          <Icon @name="check" @size="sm" />
          {{t "tasks.assign.save"}}
        </Button>
      </div>
    </section>
  </template>
}
