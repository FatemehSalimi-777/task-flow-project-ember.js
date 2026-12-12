import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Input from 'taskflow/components/ui/input';
import Textarea from 'taskflow/components/ui/textarea';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  type TasksModel,
  type TaskListItem,
} from 'taskflow/types/tasks';

import type { Task, UpdatePayload } from 'taskflow/types/entities';

interface TaskEditSignature {
  Args: {
    item: TaskListItem;
    model: TasksModel;
    onSaved: (item: TaskListItem) => void;
    onCancel: () => void;
  };
}

interface TaskDraft {
  title: string;
  description: string;
  status: string;
  priority: string;
  assigneeId: string;
  dueDate: string;
  estimatedHours: string;
  tags: string;
}

function createDraft(task: Task): TaskDraft {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId ?? '',
    dueDate: task.dueDate ?? '',
    estimatedHours: String(task.estimatedHours),
    tags: task.tags.join(', '),
  };
}

export default class TaskEdit extends Component<TaskEditSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;

  @tracked draft = createDraft(this.args.item.task);

  @tracked isSaving = false;
  @tracked errorKey = '';

  get canEdit(): boolean {
    return this.session.isAdmin || this.session.isManager;
  }

  get project() {
    return this.args.model.projects.find(
      (project) => project.id === this.args.item.task.projectId,
    );
  }

  get projectName(): string {
    return this.project?.name ?? this.intl.t('tasks.unknown-project');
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

  get assigneeOptions(): SelectOption[] {
    const project = this.project;

    const users = project
      ? this.args.model.users.filter(
          (user) =>
            user.active &&
            (project.memberIds.includes(user.id) ||
              project.ownerId === user.id),
        )
      : [];

    const options: SelectOption[] = [
      {
        value: '',
        label: this.intl.t('tasks.unassigned'),
      },

      ...users.map((user) => ({
        value: user.id,
        label: user.name,
      })),
    ];

    const currentAssigneeId = this.args.item.task.assigneeId;

    // Preserve an existing historical assignment.
    if (
      currentAssigneeId &&
      !options.some((option) => option.value === currentAssigneeId)
    ) {
      options.push({
        value: currentAssigneeId,
        label:
          this.args.item.assigneeName ?? this.intl.t('tasks.unknown-assignee'),
      });
    }

    return options;
  }

  get isSubmitDisabled(): boolean {
    return (
      this.isSaving ||
      !this.canEdit ||
      !this.project ||
      this.project.status === 'archived'
    );
  }

  @action
  updateField(field: keyof TaskDraft, value: string): void {
    this.draft = {
      ...this.draft,
      [field]: value,
    };

    this.errorKey = '';
  }

  @action
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    const editorId = this.session.user?.id;

    if (!editorId || this.isSubmitDisabled) {
      return;
    }

    this.errorKey = '';

    const draft = { ...this.draft };
    const originalTask = this.args.item.task;

    const title = draft.title.trim();
    const description = draft.description.trim();

    if (!title || title.length > 100) {
      this.errorKey = 'tasks.create.invalid-title';
      return;
    }

    if (description.length > 1000) {
      this.errorKey = 'tasks.create.invalid-description';
      return;
    }

    const status = TASK_STATUSES.find((item) => item === draft.status);

    const priority = TASK_PRIORITIES.find((item) => item === draft.priority);

    if (!status || !priority) {
      this.errorKey = 'tasks.create.invalid-selection';
      return;
    }

    const estimatedHours = Number(draft.estimatedHours);

    if (
      !draft.estimatedHours.trim() ||
      !Number.isFinite(estimatedHours) ||
      estimatedHours < 0 ||
      estimatedHours > 10000
    ) {
      this.errorKey = 'tasks.create.invalid-hours';
      return;
    }

    const tags = [
      ...new Set(
        draft.tags
          .split(/[,،]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ];

    if (tags.length > 10 || tags.some((tag) => tag.length > 30)) {
      this.errorKey = 'tasks.create.invalid-tags';
      return;
    }

    if (draft.dueDate) {
      const parsedDate = new Date(`${draft.dueDate}T00:00:00Z`);

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate) ||
        !Number.isFinite(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== draft.dueDate
      ) {
        this.errorKey = 'tasks.edit.invalid-date';
        return;
      }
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
        !this.canEdit ||
        this.session.user?.id !== editorId ||
        this.isDestroying ||
        this.isDestroyed
      ) {
        return;
      }

      const current = tasks.find((task) => task.id === originalTask.id);

      if (!current) {
        this.errorKey = 'tasks.edit.not-found';
        return;
      }

      // Detect changes made since the editor was opened.
      if (
        current.updatedAt !== originalTask.updatedAt ||
        current.projectId !== originalTask.projectId
      ) {
        this.errorKey = 'tasks.edit.conflict';
        return;
      }

      const project = projects.find((item) => item.id === current.projectId);

      if (!project || project.status === 'archived') {
        this.errorKey = 'tasks.edit.unavailable-project';
        return;
      }

      const assigneeId = draft.assigneeId || null;

      const assignee = users.find((user) => user.id === assigneeId);

      // Validate new assignments against current API data.
      if (
        assigneeId &&
        assigneeId !== current.assigneeId &&
        (!assignee?.active ||
          (!project.memberIds.includes(assigneeId) &&
            project.ownerId !== assigneeId))
      ) {
        this.errorKey = 'tasks.create.invalid-assignee';
        return;
      }

      const payload: UpdatePayload<'tasks'> = {
        title,
        description,
        status,
        priority,
        assigneeId,
        dueDate: draft.dueDate || null,
        estimatedHours,
        tags,
        updatedAt: new Date().toISOString(),
      };

      // Preserve position unless the Kanban column changes.
      if (status !== current.status) {
        const lastPosition = tasks
          .filter(
            (task) =>
              task.id !== current.id &&
              task.projectId === current.projectId &&
              task.status === status,
          )
          .reduce((max, task) => Math.max(max, task.position), 0);

        payload.position = lastPosition + 1000;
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
        this.errorKey = 'tasks.edit.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (savedItem && !this.isDestroying && !this.isDestroyed) {
      this.args.onSaved(savedItem);
    }
  }

  <template>
    <section
      class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
      data-test-task-edit-form
    >
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-lg font-semibold text-content">
          {{t "tasks.edit.title"}}
        </h2>

        <Button
          @variant="ghost"
          @size="sm"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
          aria-label={{t "common.cancel"}}
          data-test-cancel-task-edit
        >
          <Icon @name="x" @size="sm" />
        </Button>
      </div>

      {{#if this.errorKey}}
        <div
          class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-task-edit-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}

      <form
        class="mt-5 flex flex-col gap-5"
        novalidate
        {{on "submit" this.submit}}
      >
        <Input
          @id="edit-task-title"
          @label={{t "tasks.create.task-title"}}
          @value={{this.draft.title}}
          @onChange={{fn this.updateField "title"}}
          @required={{true}}
          @disabled={{this.isSaving}}
          maxlength="100"
          data-test-edit-task-title
        />

        <Textarea
          @id="edit-task-description"
          @label={{t "projects.create.description"}}
          @value={{this.draft.description}}
          @onChange={{fn this.updateField "description"}}
          @rows={{4}}
          @maxLength={{1000}}
          @showCount={{true}}
          @disabled={{this.isSaving}}
          data-test-edit-task-description
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <p class="text-sm font-medium text-content">
              {{t "tasks.project-filter"}}
            </p>

            <p
              class="min-h-10 rounded-input border border-border bg-surface-hover px-3 py-2 text-sm text-muted"
              data-test-edit-task-project
            >
              {{this.projectName}}
            </p>

            <p class="text-xs text-muted">
              {{t "tasks.edit.project-note"}}
            </p>
          </div>

          <Select
            @id="edit-task-assignee"
            @label={{t "tasks.assignee-filter"}}
            @value={{this.draft.assigneeId}}
            @options={{this.assigneeOptions}}
            @onChange={{fn this.updateField "assigneeId"}}
            @disabled={{this.isSaving}}
            data-test-edit-task-assignee
          />

          <Select
            @id="edit-task-status"
            @label={{t "projects.status"}}
            @value={{this.draft.status}}
            @options={{this.statusOptions}}
            @onChange={{fn this.updateField "status"}}
            @disabled={{this.isSaving}}
            data-test-edit-task-status
          />

          <Select
            @id="edit-task-priority"
            @label={{t "projects.priority"}}
            @value={{this.draft.priority}}
            @options={{this.priorityOptions}}
            @onChange={{fn this.updateField "priority"}}
            @disabled={{this.isSaving}}
            data-test-edit-task-priority
          />

          <Input
            @id="edit-task-due-date"
            @type="date"
            @label={{t "projects.create.due-date"}}
            @value={{this.draft.dueDate}}
            @onChange={{fn this.updateField "dueDate"}}
            @disabled={{this.isSaving}}
            data-test-edit-task-due-date
          />

          <Input
            @id="edit-task-estimated-hours"
            @type="number"
            @label={{t "tasks.create.estimated-hours"}}
            @value={{this.draft.estimatedHours}}
            @onChange={{fn this.updateField "estimatedHours"}}
            @required={{true}}
            @disabled={{this.isSaving}}
            min="0"
            max="10000"
            step="any"
            data-test-edit-task-estimated-hours
          />
        </div>

        <Input
          @id="edit-task-tags"
          @label={{t "tasks.create.tags"}}
          @hint={{t "tasks.create.tags-hint"}}
          @value={{this.draft.tags}}
          @onChange={{fn this.updateField "tags"}}
          @disabled={{this.isSaving}}
          data-test-edit-task-tags
        />

        <div
          class="flex flex-wrap justify-end gap-3 border-t border-border pt-5"
        >
          <Button
            @variant="outline"
            @disabled={{this.isSaving}}
            @onClick={{this.cancel}}
          >
            {{t "common.cancel"}}
          </Button>

          <Button
            @type="submit"
            @loading={{this.isSaving}}
            @disabled={{this.isSubmitDisabled}}
            data-test-edit-task-submit
          >
            {{t "common.save"}}
          </Button>
        </div>
      </form>
    </section>
  </template>
}
