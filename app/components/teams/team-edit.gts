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

import type { User, UpdatePayload } from 'taskflow/types/entities';
import type { TeamListItem, TeamsModel } from 'taskflow/types/teams';

import { buildTeamList } from 'taskflow/utils/team-list';

interface TeamEditSignature {
  Args: {
    item: TeamListItem;
    model: TeamsModel;
    onSaved: (item: TeamListItem) => void;
    onCancel: () => void;
  };
}

interface TeamEditDraft {
  name: string;
  description: string;
  leaderId: string;
  memberIds: string[];
}

function normalizeTeamName(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .toLocaleLowerCase();
}

function sameMemberIds(
  first: readonly string[],
  second: readonly string[],
): boolean {
  const firstIds = [...first].sort();
  const secondIds = [...second].sort();

  return (
    firstIds.length === secondIds.length &&
    firstIds.every((id, index) => id === secondIds[index])
  );
}

export default class TeamEdit extends Component<TeamEditSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked isSaving = false;
  @tracked errorKey = '';

  @tracked draft: TeamEditDraft = {
    name: this.args.item.team.name,
    description: this.args.item.team.description,
    leaderId: this.args.item.team.leaderId,
    memberIds: [...this.args.item.team.memberIds],
  };

  get canEdit(): boolean {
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

  private canContinue(editorId: string, model: TeamsModel): boolean {
    return (
      this.canEdit &&
      this.session.user?.id === editorId &&
      this.args.model === model &&
      !this.isDestroying &&
      !this.isDestroyed
    );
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
    if (
      this.isSaving ||
      (value && !this.activeUsers.some((user) => user.id === value))
    ) {
      return;
    }

    const memberIds = new Set(this.draft.memberIds);

    if (value) {
      memberIds.add(value);
    }

    this.draft = {
      ...this.draft,
      leaderId: value,
      memberIds: [...memberIds],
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
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    const editorId = this.session.user?.id;

    if (!editorId || !this.canEdit || this.isSaving) {
      return;
    }

    const original = this.args.item.team;
    const model = this.args.model;

    const name = this.draft.name.trim();
    const description = this.draft.description.trim();
    const leaderId = this.draft.leaderId;

    const memberIds = [...new Set([...this.draft.memberIds, leaderId])];

    this.errorKey = '';

    if (name.length < 2 || name.length > 80) {
      this.errorKey = 'teams.edit.invalid-name';
      return;
    }

    if (description.length > 500) {
      this.errorKey = 'teams.edit.invalid-description';
      return;
    }

    if (!leaderId) {
      this.errorKey = 'teams.edit.invalid-leader';
      return;
    }

    this.isSaving = true;

    try {
      const [teams, users] = await Promise.all([
        this.api.findAll('teams'),
        this.api.findAll('users'),
      ]);

      if (!this.canContinue(editorId, model)) {
        return;
      }

      const current = teams.find((team) => team.id === original.id);

      if (!current) {
        this.errorKey = 'teams.edit.not-found';
        return;
      }

      // Protect against overwriting another administrator's changes.
      if (
        current.name !== original.name ||
        current.description !== original.description ||
        current.leaderId !== original.leaderId ||
        !sameMemberIds(current.memberIds, original.memberIds)
      ) {
        this.errorKey = 'teams.edit.conflict';
        return;
      }

      const normalizedName = normalizeTeamName(name);

      const duplicate = teams.some(
        (team) =>
          team.id !== original.id &&
          normalizeTeamName(team.name) === normalizedName,
      );

      if (duplicate) {
        this.errorKey = 'teams.edit.duplicate-name';
        return;
      }

      const activeUsersById = new Map(
        users.filter((user) => user.active).map((user) => [user.id, user]),
      );

      if (!activeUsersById.has(leaderId)) {
        this.errorKey = 'teams.edit.invalid-leader';
        return;
      }

      // Preserve existing inactive or unresolved memberships.
      const originalMemberIds = new Set(original.memberIds);

      if (
        memberIds.some(
          (id) => !activeUsersById.has(id) && !originalMemberIds.has(id),
        )
      ) {
        this.errorKey = 'teams.edit.invalid-members';
        return;
      }

      const payload: UpdatePayload<'teams'> = {
        name,
        description,
        leaderId,
        memberIds,
      };

      const updatedTeam = await this.api.updateRecord(
        'teams',
        original.id,
        payload,
      );

      if (!this.canContinue(editorId, model)) {
        return;
      }

      const updatedItem = buildTeamList(
        [updatedTeam],
        users,
        model.projects,
      )[0];

      if (!updatedItem) {
        throw new Error('Unable to resolve updated team');
      }

      this.args.onSaved(updatedItem);
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.errorKey = 'teams.edit.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }
  }

  <template>
    {{#if this.canEdit}}
      <section
        class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
        data-test-team-edit-form
      >
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-content">
              {{t "teams.edit.title"}}
            </h2>

            <p class="mt-1 text-sm text-muted">
              {{@item.team.name}}
            </p>
          </div>

          <Button
            @variant="ghost"
            @size="sm"
            @disabled={{this.isSaving}}
            @onClick={{this.cancel}}
            aria-label={{t "common.cancel"}}
            data-test-cancel-team-edit
          >
            <Icon @name="x" @size="sm" />
          </Button>
        </div>

        {{#if this.errorKey}}
          <div
            class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
            role="alert"
            data-test-team-edit-error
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
            @id="edit-team-name"
            @label={{t "teams.create.name"}}
            @value={{this.draft.name}}
            @onChange={{fn this.updateField "name"}}
            @required={{true}}
            @disabled={{this.isSaving}}
            maxlength="80"
            data-test-edit-team-name
          />

          <Textarea
            @id="edit-team-description"
            @label={{t "teams.create.description"}}
            @value={{this.draft.description}}
            @onChange={{fn this.updateField "description"}}
            @rows={{4}}
            @maxLength={{500}}
            @showCount={{true}}
            @disabled={{this.isSaving}}
            data-test-edit-team-description
          />

          <Select
            @id="edit-team-leader"
            @label={{t "teams.create.leader"}}
            @value={{this.draft.leaderId}}
            @options={{this.leaderOptions}}
            @onChange={{this.updateLeader}}
            @required={{true}}
            @disabled={{this.isSaving}}
            data-test-edit-team-leader
          />

          <fieldset
            class="rounded-card border border-border p-4"
            disabled={{this.isSaving}}
            data-test-edit-team-members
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
                    data-test-edit-team-member={{user.id}}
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
              @onClick={{this.cancel}}
            >
              {{t "common.cancel"}}
            </Button>

            <Button
              @type="submit"
              @loading={{this.isSaving}}
              @disabled={{this.isSubmitDisabled}}
              data-test-edit-team-submit
            >
              {{t "common.save"}}
            </Button>
          </div>
        </form>
      </section>
    {{/if}}
  </template>
}
