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

import type { CreatePayload, Project, User } from 'taskflow/types/entities';
import { getNextTaskPosition } from 'taskflow/utils/task-position';
import {
  canPerformTaskAction,
  isTaskProjectWritable,
} from 'taskflow/utils/task-permissions';

interface TaskCreateSignature {
  Args: {
    model: TasksModel;
    onCreated: (item: TaskListItem) => void;
  };
}

interface TaskDraft {
  title: string;
  description: string;
  projectId: string;
  status: string;
  priority: string;
  assigneeId: string;
  dueDate: string;
  estimatedHours: string;
  tags: string;
}

function createDraft(): TaskDraft {
  return {
    title: '',
    description: '',
    projectId: '',
    status: 'todo',
    priority: 'medium',
    assigneeId: '',
    dueDate: '',
    estimatedHours: '0',
    tags: '',
  };
}

function getEligibleUsers(project: Project, users: User[]): User[] {
  return users.filter(
    (user) =>
      user.active &&
      (project.memberIds.includes(user.id) || project.ownerId === user.id),
  );
}

export default class TaskCreate extends Component<TaskCreateSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;

  @tracked isOpen = false;
  @tracked isSaving = false;
  @tracked success = false;
  @tracked errorKey = '';

  @tracked draft = createDraft();

  get canCreate(): boolean {
    return canPerformTaskAction(this.session.user?.role, 'create');
  }

  get availableProjects(): Project[] {
    return this.args.model.projects.filter((project) =>
      isTaskProjectWritable(project),
    );
  }

  get selectedProject(): Project | undefined {
    return this.availableProjects.find(
      (project) => project.id === this.draft.projectId,
    );
  }

  get projectOptions(): SelectOption[] {
    return this.availableProjects.map((project) => ({
      value: project.id,
      label: project.name,
    }));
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
    const project = this.selectedProject;

    const users = project
      ? getEligibleUsers(project, this.args.model.users)
      : [];

    return [
      {
        value: '',
        label: this.intl.t('tasks.unassigned'),
      },

      ...users.map((user) => ({
        value: user.id,
        label: user.name,
      })),
    ];
  }

  get isAssigneeDisabled(): boolean {
    return this.isSaving || !this.selectedProject;
  }

  get isSubmitDisabled(): boolean {
    return this.isSaving || !this.availableProjects.length;
  }

  @action
  open(): void {
    if (!this.canCreate || this.isSaving) {
      return;
    }

    this.draft = createDraft();
    this.errorKey = '';
    this.success = false;
    this.isOpen = true;
  }

  @action
  close(): void {
    if (this.isSaving) {
      return;
    }

    this.isOpen = false;
    this.draft = createDraft();
    this.errorKey = '';
  }

  @action
  updateField(field: keyof TaskDraft, value: string): void {
    this.draft = {
      ...this.draft,
      [field]: value,
    };

    this.errorKey = '';

    if (field === 'projectId') {
      this.draft = {
        ...this.draft,
        assigneeId: '',
      };
    }
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    const reporter = this.session.user;

    if (!reporter || !this.canCreate || this.isSaving) {
      return;
    }

    this.errorKey = '';

    const title = this.draft.title.trim();
    const description = this.draft.description.trim();

    if (!title || title.length > 100) {
      this.errorKey = 'tasks.create.invalid-title';
      return;
    }

    if (description.length > 1000) {
      this.errorKey = 'tasks.create.invalid-description';
      return;
    }

    if (!this.selectedProject) {
      this.errorKey = 'tasks.create.invalid-project';
      return;
    }

    const status = TASK_STATUSES.find((item) => item === this.draft.status);

    const priority = TASK_PRIORITIES.find(
      (item) => item === this.draft.priority,
    );

    if (!status || !priority) {
      this.errorKey = 'tasks.create.invalid-selection';
      return;
    }

    const estimatedHours = Number(this.draft.estimatedHours);

    if (
      !this.draft.estimatedHours.trim() ||
      !Number.isFinite(estimatedHours) ||
      estimatedHours < 0 ||
      estimatedHours > 10000
    ) {
      this.errorKey = 'tasks.create.invalid-hours';
      return;
    }

    const tags = [
      ...new Set(
        this.draft.tags
          .split(/[,،]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ];

    if (tags.length > 10 || tags.some((tag) => tag.length > 30)) {
      this.errorKey = 'tasks.create.invalid-tags';
      return;
    }

    const { projectId, assigneeId, dueDate } = this.draft;

    this.isSaving = true;

    try {
      // Validate against the latest API data.
      const [projects, users, tasks] = await Promise.all([
        this.api.findAll('projects'),
        this.api.findAll('users'),
        this.api.findAll('tasks', { projectId }),
      ]);

      if (
        !this.canCreate ||
        this.session.user?.id !== reporter.id ||
        this.isDestroying ||
        this.isDestroyed
      ) {
        return;
      }

      const project = projects.find(
        (item) => item.id === projectId && isTaskProjectWritable(item),
      );

      if (!project) {
        this.errorKey = 'tasks.create.invalid-project';
        return;
      }

      const assignee = getEligibleUsers(project, users).find(
        (user) => user.id === assigneeId,
      );

      if (assigneeId && !assignee) {
        this.errorKey = 'tasks.create.invalid-assignee';
        return;
      }

      // Append to the end of the corresponding status column.
      const position = getNextTaskPosition(tasks, project.id, status);

      const now = new Date().toISOString();

      const payload: CreatePayload<'tasks'> = {
        projectId: project.id,
        title,
        description,
        status,
        priority,
        assigneeId: assignee?.id ?? null,
        reporterId: reporter.id,
        tags,
        position,
        estimatedHours,
        dueDate: dueDate || null,
        createdAt: now,
        updatedAt: now,
      };

      const task = await this.api.createRecord('tasks', payload);

      if (this.isDestroying || this.isDestroyed) {
        return;
      }

      const item: TaskListItem = {
        task,
        projectName: project.name,
        assigneeName: assignee?.name ?? null,
        dueDate: task.dueDate ? new Date(`${task.dueDate}T12:00:00`) : null,

        statusKey: `dashboard.status.${task.status}`,
        priorityKey: `projects.priority.${task.priority}`,
      };

      this.args.onCreated(item);

      this.isOpen = false;
      this.draft = createDraft();
      this.success = true;
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.errorKey = 'tasks.create.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }
  }

  <template>
    {{#if this.canCreate}}
      <div class="mb-5">
        {{#unless this.isOpen}}
          <div class="flex justify-end">
            <Button @onClick={{this.open}} data-test-new-task>
              <Icon @name="plus" @size="sm" />
              {{t "tasks.create.title"}}
            </Button>
          </div>
        {{/unless}}

        {{#if this.success}}
          <p
            class="mt-3 text-sm font-medium text-content"
            role="status"
            data-test-task-create-success
          >
            {{t "tasks.create.success"}}
          </p>
        {{/if}}

        {{#if this.isOpen}}
          <section
            class="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
            data-test-task-create-form
          >
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-lg font-semibold text-content">
                {{t "tasks.create.title"}}
              </h2>

              <Button
                @variant="ghost"
                @size="sm"
                @disabled={{this.isSaving}}
                @onClick={{this.close}}
                aria-label={{t "common.cancel"}}
                data-test-cancel-task-create
              >
                <Icon @name="x" @size="sm" />
              </Button>
            </div>

            {{#unless this.availableProjects.length}}
              <p class="mt-4 text-sm text-muted">
                {{t "tasks.create.no-projects"}}
              </p>
            {{/unless}}

            {{#if this.errorKey}}
              <div
                class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
                role="alert"
                data-test-task-create-error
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
                @id="new-task-title"
                @label={{t "tasks.create.task-title"}}
                @value={{this.draft.title}}
                @onChange={{fn this.updateField "title"}}
                @required={{true}}
                @disabled={{this.isSaving}}
                maxlength="100"
                data-test-new-task-title
              />

              <Textarea
                @id="new-task-description"
                @label={{t "projects.create.description"}}
                @value={{this.draft.description}}
                @onChange={{fn this.updateField "description"}}
                @rows={{4}}
                @maxLength={{1000}}
                @showCount={{true}}
                @disabled={{this.isSaving}}
                data-test-new-task-description
              />

              <div class="grid gap-4 sm:grid-cols-2">
                <Select
                  @id="new-task-project"
                  @label={{t "tasks.project-filter"}}
                  @placeholder={{t "tasks.create.select-project"}}
                  @value={{this.draft.projectId}}
                  @options={{this.projectOptions}}
                  @onChange={{fn this.updateField "projectId"}}
                  @required={{true}}
                  @disabled={{this.isSaving}}
                  data-test-new-task-project
                />

                <Select
                  @id="new-task-assignee"
                  @label={{t "tasks.assignee-filter"}}
                  @value={{this.draft.assigneeId}}
                  @options={{this.assigneeOptions}}
                  @onChange={{fn this.updateField "assigneeId"}}
                  @disabled={{this.isAssigneeDisabled}}
                  data-test-new-task-assignee
                />

                <Select
                  @id="new-task-status"
                  @label={{t "projects.status"}}
                  @value={{this.draft.status}}
                  @options={{this.statusOptions}}
                  @onChange={{fn this.updateField "status"}}
                  @disabled={{this.isSaving}}
                  data-test-new-task-status
                />

                <Select
                  @id="new-task-priority"
                  @label={{t "projects.priority"}}
                  @value={{this.draft.priority}}
                  @options={{this.priorityOptions}}
                  @onChange={{fn this.updateField "priority"}}
                  @disabled={{this.isSaving}}
                  data-test-new-task-priority
                />

                <Input
                  @id="new-task-due-date"
                  @type="date"
                  @label={{t "dashboard.due-date"}}
                  @value={{this.draft.dueDate}}
                  @onChange={{fn this.updateField "dueDate"}}
                  @disabled={{this.isSaving}}
                  data-test-new-task-due-date
                />

                <Input
                  @id="new-task-estimated-hours"
                  @type="number"
                  @label={{t "tasks.create.estimated-hours"}}
                  @value={{this.draft.estimatedHours}}
                  @onChange={{fn this.updateField "estimatedHours"}}
                  @required={{true}}
                  @disabled={{this.isSaving}}
                  min="0"
                  max="10000"
                  step="any"
                  data-test-new-task-estimated-hours
                />
              </div>

              <Input
                @id="new-task-tags"
                @label={{t "tasks.create.tags"}}
                @hint={{t "tasks.create.tags-hint"}}
                @value={{this.draft.tags}}
                @onChange={{fn this.updateField "tags"}}
                @disabled={{this.isSaving}}
                data-test-new-task-tags
              />

              <div
                class="flex flex-wrap justify-end gap-3 border-t border-border pt-5"
              >
                <Button
                  @variant="outline"
                  @disabled={{this.isSaving}}
                  @onClick={{this.close}}
                >
                  {{t "common.cancel"}}
                </Button>

                <Button
                  @type="submit"
                  @loading={{this.isSaving}}
                  @disabled={{this.isSubmitDisabled}}
                  data-test-create-task-submit
                >
                  {{t "common.create"}}
                </Button>
              </div>
            </form>
          </section>
        {{/if}}
      </div>
    {{/if}}
  </template>
}
