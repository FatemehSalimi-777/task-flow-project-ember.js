import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { t } from 'ember-intl';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Input from 'taskflow/components/ui/input';
import Textarea from 'taskflow/components/ui/textarea';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import type { CreatePayload, User } from 'taskflow/types/entities';

import type { TeamListItem, TeamsModel } from 'taskflow/types/teams';

import { buildTeamList } from 'taskflow/utils/team-list';

interface TeamCreateSignature {
  Args: {
    model: TeamsModel;
    onCreated: (item: TeamListItem) => void;
  };
}

interface TeamDraft {
  name: string;
  description: string;
  leaderId: string;
  memberIds: string[];
}

function createDraft(): TeamDraft {
  return {
    name: '',
    description: '',
    leaderId: '',
    memberIds: [],
  };
}

function normalizeTeamName(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .toLocaleLowerCase();
}

export default class TeamCreate extends Component<TeamCreateSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked isOpen = false;
  @tracked isSaving = false;
  @tracked success = false;
  @tracked errorKey = '';

  @tracked draft = createDraft();

  get canCreate(): boolean {
    return this.session.isAdmin;
  }

  get activeUsers(): User[] {
    return this.args.model.users
      .filter((user) => user.active)
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  get leaderOptions(): SelectOption[] {
    return this.activeUsers.map((user) => ({
      value: user.id,
      label: user.name,
    }));
  }

  get memberCount(): number {
    return new Set([
      ...this.draft.memberIds,
      ...(this.draft.leaderId ? [this.draft.leaderId] : []),
    ]).size;
  }

  get isSubmitDisabled(): boolean {
    return this.isSaving || !this.activeUsers.length;
  }

  @action
  isMemberSelected(userId: string): boolean {
    return (
      userId === this.draft.leaderId || this.draft.memberIds.includes(userId)
    );
  }

  @action
  isLeader(userId: string): boolean {
    return userId === this.draft.leaderId;
  }

  @action
  isMemberDisabled(userId: string): boolean {
    return this.isSaving || userId === this.draft.leaderId;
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
  updateField(field: 'name' | 'description', value: string): void {
    if (this.isSaving) {
      return;
    }

    this.draft = {
      ...this.draft,
      [field]: value,
    };

    this.errorKey = '';
  }

  @action
  updateLeader(value: string): void {
    if (this.isSaving) {
      return;
    }

    if (value && !this.activeUsers.some((user) => user.id === value)) {
      return;
    }

    this.draft = {
      ...this.draft,
      leaderId: value,
    };

    this.errorKey = '';
  }

  @action
  toggleMember(userId: string, event: Event): void {
    const target = event.target;

    if (
      !(target instanceof HTMLInputElement) ||
      this.isSaving ||
      userId === this.draft.leaderId ||
      !this.activeUsers.some((user) => user.id === userId)
    ) {
      return;
    }

    const memberIds = new Set(this.draft.memberIds);

    if (target.checked) {
      memberIds.add(userId);
    } else {
      memberIds.delete(userId);
    }

    this.draft = {
      ...this.draft,
      memberIds: [...memberIds],
    };

    this.errorKey = '';
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    const creator = this.session.user;

    if (!creator || !this.canCreate || !this.isOpen || this.isSaving) {
      return;
    }
    this.errorKey = '';

    const name = this.draft.name.trim();
    const description = this.draft.description.trim();
    const leaderId = this.draft.leaderId;
    const model = this.args.model;

    if (name.length < 2 || name.length > 80) {
      this.errorKey = 'teams.create.invalid-name';
      return;
    }

    if (description.length > 500) {
      this.errorKey = 'teams.create.invalid-description';
      return;
    }

    if (!leaderId) {
      this.errorKey = 'teams.create.invalid-leader';
      return;
    }

    const memberIds = [...new Set([leaderId, ...this.draft.memberIds])];

    this.isSaving = true;

    try {
      // Always validate against the latest API records.
      const [teams, users] = await Promise.all([
        this.api.findAll('teams'),
        this.api.findAll('users'),
      ]);

      if (
        !this.canCreate ||
        this.session.user?.id !== creator.id ||
        this.isDestroying ||
        this.isDestroyed ||
        this.args.model !== model
      ) {
        return;
      }

      const normalizedName = normalizeTeamName(name);

      const duplicate = teams.some(
        (team) => normalizeTeamName(team.name) === normalizedName,
      );

      if (duplicate) {
        this.errorKey = 'teams.create.duplicate-name';
        return;
      }

      const activeUsersById = new Map(
        users.filter((user) => user.active).map((user) => [user.id, user]),
      );

      const leader = activeUsersById.get(leaderId);

      if (!leader) {
        this.errorKey = 'teams.create.invalid-leader';
        return;
      }

      if (memberIds.some((memberId) => !activeUsersById.has(memberId))) {
        this.errorKey = 'teams.create.invalid-members';
        return;
      }

      const payload: CreatePayload<'teams'> = {
        name,
        description,
        leaderId: leader.id,
        memberIds,
      };

      // Persist the team through the existing API service.
      const team = await this.api.createRecord('teams', payload);

      if (
        this.isDestroying ||
        this.isDestroyed ||
        !this.canCreate ||
        this.session.user?.id !== creator.id ||
        this.args.model !== model
      ) {
        return;
      }

      const item = buildTeamList([team], users, this.args.model.projects)[0];

      if (!item) {
        throw new Error('Unable to resolve created team');
      }

      this.args.onCreated(item);

      this.isOpen = false;
      this.draft = createDraft();
      this.success = true;
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.errorKey = 'teams.create.save-error';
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
            <Button @onClick={{this.open}} data-test-new-team>
              <Icon @name="plus" @size="sm" />
              {{t "teams.create.open"}}
            </Button>
          </div>
        {{/unless}}

        {{#if this.success}}
          <p
            class="mt-3 text-sm font-medium text-content"
            role="status"
            data-test-team-create-success
          >
            {{t "teams.create.success"}}
          </p>
        {{/if}}

        {{#if this.isOpen}}
          <section
            class="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
            data-test-team-create-form
          >
            <div class="flex items-center justify-between gap-3">
              <h2 class="text-lg font-semibold text-content">
                {{t "teams.create.title"}}
              </h2>

              <Button
                @variant="ghost"
                @size="sm"
                @disabled={{this.isSaving}}
                @onClick={{this.close}}
                aria-label={{t "common.cancel"}}
                data-test-cancel-team-create
              >
                <Icon @name="x" @size="sm" />
              </Button>
            </div>

            {{#unless this.activeUsers.length}}
              <p class="mt-4 text-sm text-warning">
                {{t "teams.create.no-active-users"}}
              </p>
            {{/unless}}

            {{#if this.errorKey}}
              <div
                class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
                role="alert"
                data-test-team-create-error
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
                @id="new-team-name"
                @label={{t "teams.create.name"}}
                @value={{this.draft.name}}
                @onChange={{fn this.updateField "name"}}
                @placeholder={{t "teams.create.name-placeholder"}}
                @required={{true}}
                @disabled={{this.isSaving}}
                maxlength="80"
                data-test-new-team-name
              />

              <Textarea
                @id="new-team-description"
                @label={{t "teams.create.description"}}
                @value={{this.draft.description}}
                @onChange={{fn this.updateField "description"}}
                @placeholder={{t "teams.create.description-placeholder"}}
                @rows={{4}}
                @maxLength={{500}}
                @showCount={{true}}
                @disabled={{this.isSaving}}
                data-test-new-team-description
              />

              <Select
                @id="new-team-leader"
                @label={{t "teams.create.leader"}}
                @placeholder={{t "teams.create.select-leader"}}
                @value={{this.draft.leaderId}}
                @options={{this.leaderOptions}}
                @onChange={{this.updateLeader}}
                @required={{true}}
                @disabled={{this.isSaving}}
                data-test-new-team-leader
              />

              <fieldset
                class="rounded-card border border-border p-4"
                disabled={{this.isSaving}}
                data-test-team-members-fieldset
              >
                <legend class="px-2 text-sm font-medium text-content">
                  {{t "teams.create.members"}}
                </legend>

                <p class="mb-4 text-xs text-muted">
                  {{t "teams.create.members-hint" count=this.memberCount}}
                </p>

                <div class="grid gap-3 sm:grid-cols-2">
                  {{#each this.activeUsers key="id" as |user|}}
                    <label
                      class="flex min-w-0 items-center gap-3 rounded-input border border-border p-3 text-sm text-content"
                    >
                      <input
                        type="checkbox"
                        class="size-4 shrink-0 accent-brand"
                        checked={{this.isMemberSelected user.id}}
                        disabled={{this.isMemberDisabled user.id}}
                        data-test-team-member-option={{user.id}}
                        {{on "change" (fn this.toggleMember user.id)}}
                      />

                      <span class="min-w-0 break-words">
                        {{user.name}}

                        {{#if (this.isLeader user.id)}}
                          <span class="text-xs text-muted">
                            ({{t "teams.create.leader-badge"}})
                          </span>
                        {{/if}}
                      </span>
                    </label>
                  {{/each}}
                </div>
              </fieldset>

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
                  data-test-create-team-submit
                >
                  <Icon @name="plus" @size="sm" />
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
