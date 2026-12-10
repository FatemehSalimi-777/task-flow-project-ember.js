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
import Select, { type SelectOption } from 'taskflow/components/ui/select';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import { PROJECT_STATUSES, PROJECT_PRIORITIES } from 'taskflow/types/projects';

import type { Project, UpdatePayload } from 'taskflow/types/entities';
import { canPerformProjectAction } from 'taskflow/utils/project-permissions';

interface ProjectEditSignature {
  Args: {
    project: Project;
    onSaved: (project: Project) => void;
    onCancel: () => void;
  };
}

interface ProjectEditDraft {
  name: string;
  description: string;
  status: string;
  priority: string;
  startDate: string;
  dueDate: string;
}

export default class ProjectEdit extends Component<ProjectEditSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;

  @tracked isSaving = false;
  @tracked errorKey = '';

  @tracked draft: ProjectEditDraft = {
    name: this.args.project.name,
    description: this.args.project.description,
    status: this.args.project.status,
    priority: this.args.project.priority,
    startDate: this.args.project.startDate ?? '',
    dueDate: this.args.project.dueDate ?? '',
  };

  get canEdit(): boolean {
    return canPerformProjectAction(this.session.user?.role, 'edit');
  }

  get statusOptions(): SelectOption[] {
    return PROJECT_STATUSES.map((status) => ({
      value: status,
      label: this.intl.t(`projects.status.${status}`),
    }));
  }

  get priorityOptions(): SelectOption[] {
    return PROJECT_PRIORITIES.map((priority) => ({
      value: priority,
      label: this.intl.t(`projects.priority.${priority}`),
    }));
  }

  @action
  updateField(field: keyof ProjectEditDraft, value: string): void {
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

    if (!this.canEdit || this.isSaving) {
      return;
    }

    this.errorKey = '';

    const name = this.draft.name.trim();
    const description = this.draft.description.trim();

    if (!name || name.length > 100) {
      this.errorKey = 'projects.create.invalid-name';
      return;
    }

    if (description.length > 1000) {
      this.errorKey = 'projects.create.invalid-description';
      return;
    }

    const status = PROJECT_STATUSES.find((item) => item === this.draft.status);

    const priority = PROJECT_PRIORITIES.find(
      (item) => item === this.draft.priority,
    );

    if (!status || !priority) {
      this.errorKey = 'projects.create.invalid-selection';
      return;
    }

    const { startDate, dueDate } = this.draft;

    if (startDate && dueDate && dueDate < startDate) {
      this.errorKey = 'projects.create.invalid-dates';
      return;
    }

    const payload: UpdatePayload<'projects'> = {
      name,
      description,
      status,
      priority,
      startDate: startDate || null,
      dueDate: dueDate || null,
      updatedAt: new Date().toISOString(),
    };

    this.isSaving = true;

    let updatedProject: Project;

    try {
      updatedProject = await this.api.updateRecord(
        'projects',
        this.args.project.id,
        payload,
      );
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.errorKey = 'projects.edit.save-error';
      }

      return;
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (!this.isDestroying && !this.isDestroyed) {
      this.args.onSaved(updatedProject);
    }
  }

  <template>
    {{#if this.canEdit}}
      <section
        class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
        data-test-project-edit-form
      >
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-content">
              {{t "projects.edit.title"}}
            </h2>

            <p class="mt-1 text-sm text-muted">
              {{@project.name}}
            </p>
          </div>

          <Button
            @variant="ghost"
            @size="sm"
            @disabled={{this.isSaving}}
            @onClick={{this.cancel}}
            aria-label={{t "common.cancel"}}
          >
            <Icon @name="x" @size="sm" />
          </Button>
        </div>

        {{#if this.errorKey}}
          <div
            class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
            role="alert"
            data-test-project-edit-error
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
            @id="edit-project-name"
            @label={{t "projects.create.name"}}
            @value={{this.draft.name}}
            @onChange={{fn this.updateField "name"}}
            @required={{true}}
            @disabled={{this.isSaving}}
            maxlength="100"
            data-test-edit-project-name
          />

          <Textarea
            @id="edit-project-description"
            @label={{t "projects.create.description"}}
            @value={{this.draft.description}}
            @onChange={{fn this.updateField "description"}}
            @rows={{4}}
            @maxLength={{1000}}
            @showCount={{true}}
            @disabled={{this.isSaving}}
            data-test-edit-project-description
          />

          <div class="grid gap-4 sm:grid-cols-2">
            <Select
              @id="edit-project-status"
              @label={{t "projects.status"}}
              @value={{this.draft.status}}
              @options={{this.statusOptions}}
              @onChange={{fn this.updateField "status"}}
              @disabled={{this.isSaving}}
              data-test-edit-project-status
            />

            <Select
              @id="edit-project-priority"
              @label={{t "projects.priority"}}
              @value={{this.draft.priority}}
              @options={{this.priorityOptions}}
              @onChange={{fn this.updateField "priority"}}
              @disabled={{this.isSaving}}
              data-test-edit-project-priority
            />

            <Input
              @id="edit-project-start-date"
              @type="date"
              @label={{t "projects.create.start-date"}}
              @value={{this.draft.startDate}}
              @onChange={{fn this.updateField "startDate"}}
              @disabled={{this.isSaving}}
              data-test-edit-project-start-date
            />

            <Input
              @id="edit-project-due-date"
              @type="date"
              @label={{t "projects.create.due-date"}}
              @value={{this.draft.dueDate}}
              @onChange={{fn this.updateField "dueDate"}}
              @disabled={{this.isSaving}}
              data-test-edit-project-due-date
            />
          </div>

          <p class="text-sm text-muted">
            {{t "projects.edit.assignment-note"}}
          </p>

          <div
            class="flex flex-wrap justify-end gap-3 border-t border-border pt-5"
          >
            <Button
              @variant="outline"
              @disabled={{this.isSaving}}
              @onClick={{this.cancel}}
              data-test-cancel-project-edit
            >
              {{t "common.cancel"}}
            </Button>

            <Button
              @type="submit"
              @loading={{this.isSaving}}
              data-test-edit-project-submit
            >
              {{t "common.save"}}
            </Button>
          </div>
        </form>
      </section>
    {{/if}}
  </template>
}
