import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Input from 'taskflow/components/ui/input';
import Textarea from 'taskflow/components/ui/textarea';
import Select, { type SelectOption } from 'taskflow/components/ui/select';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import { PROJECT_STATUSES, PROJECT_PRIORITIES } from 'taskflow/types/projects';

import type { CreatePayload, Team, User } from 'taskflow/types/entities';
import { canPerformProjectAction } from 'taskflow/utils/project-permissions';

interface ProjectDraft {
  name: string;
  description: string;
  status: string;
  priority: string;
  teamId: string;
  ownerId: string;
  startDate: string;
  dueDate: string;
}

function createDraft(): ProjectDraft {
  return {
    name: '',
    description: '',
    status: 'planning',
    priority: 'medium',
    teamId: '',
    ownerId: '',
    startDate: '',
    dueDate: '',
  };
}

export default class ProjectCreate extends Component {
  @service declare api: ApiService;
  @service declare session: SessionService;
  @service declare intl: IntlService;
  @service declare router: RouterService;

  @tracked isOpen = false;
  @tracked isLoadingOptions = false;
  @tracked isSaving = false;
  @tracked optionsFailed = false;
  @tracked errorKey = '';
  @tracked successKey = '';

  @tracked draft = createDraft();
  @tracked users: User[] = [];
  @tracked teams: Team[] = [];

  get canCreate(): boolean {
    return canPerformProjectAction(this.session.user?.role, 'create');
  }

  get isBusy(): boolean {
    return this.isLoadingOptions || this.isSaving;
  }

  get selectedTeam(): Team | undefined {
    return this.teams.find((team) => team.id === this.draft.teamId);
  }

  get eligibleOwners(): User[] {
    const team = this.selectedTeam;

    if (!team) {
      return [];
    }

    return this.users.filter(
      (user) =>
        user.active &&
        (team.memberIds.includes(user.id) || team.leaderId === user.id),
    );
  }

  get ownerOptions(): SelectOption[] {
    return this.eligibleOwners.map((user) => ({
      value: user.id,
      label: user.name,
    }));
  }

  get teamOptions(): SelectOption[] {
    return this.teams.map((team) => ({
      value: team.id,
      label: team.name,
    }));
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
  async open(): Promise<void> {
    if (!this.canCreate || this.isBusy) {
      return;
    }

    this.draft = createDraft();
    this.errorKey = '';
    this.successKey = '';
    this.isOpen = true;

    await this.loadOptions();
  }

  @action
  async loadOptions(): Promise<void> {
    if (this.isLoadingOptions) {
      return;
    }

    this.isLoadingOptions = true;
    this.optionsFailed = false;
    this.errorKey = '';

    try {
      const [users, teams] = await Promise.all([
        this.api.findAll('users'),
        this.api.findAll('teams'),
      ]);

      this.users = users;
      this.teams = teams;
    } catch {
      this.optionsFailed = true;
      this.errorKey = 'projects.create.options-error';
    } finally {
      this.isLoadingOptions = false;
    }
  }

  @action
  updateField(field: keyof ProjectDraft, value: string): void {
    this.draft = {
      ...this.draft,
      [field]: value,
    };

    this.errorKey = '';

    if (field === 'teamId') {
      const owner = this.eligibleOwners.find(
        (user) => user.id === this.draft.ownerId,
      );

      if (!owner) {
        this.draft = {
          ...this.draft,
          ownerId: '',
        };
      }
    }
  }

  @action
  close(): void {
    if (this.isBusy) {
      return;
    }

    this.isOpen = false;
    this.draft = createDraft();
    this.errorKey = '';
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    if (!this.canCreate || this.isBusy || this.optionsFailed) {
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

    const team = this.selectedTeam;

    const owner = this.eligibleOwners.find(
      (user) => user.id === this.draft.ownerId,
    );

    if (!team || !owner) {
      this.errorKey = 'projects.create.invalid-assignment';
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

    const now = new Date().toISOString();

    const payload: CreatePayload<'projects'> = {
      name,
      description,
      status,
      priority,
      color: '#6366f1',
      ownerId: owner.id,
      teamId: team.id,
      memberIds: this.eligibleOwners.map((user) => user.id),
      startDate: startDate || null,
      dueDate: dueDate || null,
      createdAt: now,
      updatedAt: now,
    };

    this.isSaving = true;

    try {
      await this.api.createRecord('projects', payload);
    } catch {
      this.errorKey = 'projects.create.save-error';
      return;
    } finally {
      this.isSaving = false;
    }

    if (this.isDestroying || this.isDestroyed) {
      return;
    }

    this.close();
    this.successKey = 'projects.create.success';

    if (this.router.currentRouteName === 'projects') {
      try {
        await this.router.refresh('projects');
      } catch {
        if (!this.isDestroying && !this.isDestroyed) {
          this.successKey = 'projects.create.refresh-error';
        }
      }
    }
  }

  <template>
    {{#if this.canCreate}}
      <div class="mb-5">
        {{#unless this.isOpen}}
          <div class="flex justify-end">
            <Button @onClick={{this.open}} data-test-new-project>
              <Icon @name="plus" @size="sm" />
              {{t "projects.create.title"}}
            </Button>
          </div>
        {{/unless}}

        {{#if this.successKey}}
          <p
            class="mt-3 text-sm text-content"
            role="status"
            data-test-project-create-success
          >
            {{t this.successKey}}
          </p>
        {{/if}}

        {{#if this.isOpen}}
          <section
            class="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
            data-test-project-create-form
          >
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-lg font-semibold text-content">
                {{t "projects.create.title"}}
              </h2>

              <Button
                @variant="ghost"
                @size="sm"
                @disabled={{this.isBusy}}
                @onClick={{this.close}}
                aria-label={{t "common.cancel"}}
                data-test-close-project-form
              >
                <Icon @name="x" @size="sm" />
              </Button>
            </div>

            {{#if this.errorKey}}
              <div
                class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
                role="alert"
                data-test-project-create-error
              >
                {{t this.errorKey}}
              </div>
            {{/if}}

            {{#if this.isLoadingOptions}}
              <p class="py-8 text-center text-muted" role="status">
                {{t "common.loading"}}
              </p>
            {{else if this.optionsFailed}}
              <Button
                @variant="outline"
                @onClick={{this.loadOptions}}
                class="mt-4"
              >
                {{t "projects.create.retry"}}
              </Button>
            {{else}}
              <form
                class="mt-5 flex flex-col gap-5"
                novalidate
                {{on "submit" this.submit}}
              >
                <Input
                  @id="new-project-name"
                  @label={{t "projects.create.name"}}
                  @value={{this.draft.name}}
                  @onChange={{fn this.updateField "name"}}
                  @required={{true}}
                  @disabled={{this.isSaving}}
                  maxlength="100"
                  data-test-new-project-name
                />

                <Textarea
                  @id="new-project-description"
                  @label={{t "projects.create.description"}}
                  @value={{this.draft.description}}
                  @onChange={{fn this.updateField "description"}}
                  @rows={{4}}
                  @maxLength={{1000}}
                  @showCount={{true}}
                  @disabled={{this.isSaving}}
                  data-test-new-project-description
                />

                <div class="grid gap-4 sm:grid-cols-2">
                  <Select
                    @id="new-project-status"
                    @label={{t "projects.status"}}
                    @value={{this.draft.status}}
                    @options={{this.statusOptions}}
                    @onChange={{fn this.updateField "status"}}
                    @disabled={{this.isSaving}}
                    data-test-new-project-status
                  />

                  <Select
                    @id="new-project-priority"
                    @label={{t "projects.priority"}}
                    @value={{this.draft.priority}}
                    @options={{this.priorityOptions}}
                    @onChange={{fn this.updateField "priority"}}
                    @disabled={{this.isSaving}}
                    data-test-new-project-priority
                  />

                  <Select
                    @id="new-project-team"
                    @label={{t "nav.team"}}
                    @placeholder={{t "projects.create.select-team"}}
                    @value={{this.draft.teamId}}
                    @options={{this.teamOptions}}
                    @onChange={{fn this.updateField "teamId"}}
                    @required={{true}}
                    @disabled={{this.isSaving}}
                    data-test-new-project-team
                  />

                  <Select
                    @id="new-project-owner"
                    @label={{t "projects.create.owner"}}
                    @placeholder={{t "projects.create.select-owner"}}
                    @value={{this.draft.ownerId}}
                    @options={{this.ownerOptions}}
                    @onChange={{fn this.updateField "ownerId"}}
                    @required={{true}}
                    @disabled={{if
                      this.isSaving
                      true
                      (unless this.selectedTeam true)
                    }}
                    data-test-new-project-owner
                  />

                  <Input
                    @id="new-project-start-date"
                    @type="date"
                    @label={{t "projects.create.start-date"}}
                    @value={{this.draft.startDate}}
                    @onChange={{fn this.updateField "startDate"}}
                    @disabled={{this.isSaving}}
                    data-test-new-project-start-date
                  />

                  <Input
                    @id="new-project-due-date"
                    @type="date"
                    @label={{t "projects.create.due-date"}}
                    @value={{this.draft.dueDate}}
                    @onChange={{fn this.updateField "dueDate"}}
                    @disabled={{this.isSaving}}
                    data-test-new-project-due-date
                  />
                </div>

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
                    data-test-create-project-submit
                  >
                    {{t "common.create"}}
                  </Button>
                </div>
              </form>
            {{/if}}
          </section>
        {{/if}}
      </div>
    {{/if}}
  </template>
}
