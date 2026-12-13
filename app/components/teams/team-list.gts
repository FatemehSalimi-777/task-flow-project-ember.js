import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type LocaleService from 'taskflow/services/locale';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import TeamCard from 'taskflow/components/teams/team-card';
import TeamCreate from 'taskflow/components/teams/team-create';
import type SessionService from 'taskflow/services/session';
import TeamEdit from 'taskflow/components/teams/team-edit';
import TeamDelete from 'taskflow/components/teams/team-delete';

import type { TeamListItem, TeamsModel } from 'taskflow/types/teams';

interface TeamListSignature {
  Args: {
    model: TeamsModel;
  };
}

export default class TeamList extends Component<TeamListSignature> {
  @service declare intl: IntlService;
  @service declare locale: LocaleService;
  @service declare session: SessionService;

  @tracked search = '';
  @tracked leaderId = '';
  @tracked sortBy = 'name-asc';
  @tracked creationState: {
    model: TeamsModel;
    items: TeamListItem[];
  } | null = null;
  @tracked editingTeam: TeamListItem | null = null;

  @tracked editSuccess = false;

  @tracked editState: {
    model: TeamsModel;
    items: Map<string, TeamListItem>;
  } | null = null;

  @tracked deletingTeam: TeamListItem | null = null;

  @tracked deletedTeamIds = new Set<string>();

  @tracked deleteSuccess = false;

  get leaderOptions(): SelectOption[] {
    const leaders = new Map<string, string>();

    for (const item of this.allTeams) {
      if (item.leader) {
        leaders.set(item.leader.id, item.leader.name);
      }
    }

    const options = [...leaders.entries()]
      .map(([value, label]) => ({
        value,
        label,
      }))
      .sort((first, second) =>
        first.label.localeCompare(second.label, this.locale.currentLocale),
      );

    return [
      {
        value: '',
        label: this.intl.t('teams.all-leaders'),
      },
      ...options,
    ];
  }

  get sortOptions(): SelectOption[] {
    return [
      {
        value: 'name-asc',
        label: this.intl.t('teams.sort-name-asc'),
      },
      {
        value: 'name-desc',
        label: this.intl.t('teams.sort-name-desc'),
      },
      {
        value: 'members-desc',
        label: this.intl.t('teams.sort-members'),
      },
      {
        value: 'projects-desc',
        label: this.intl.t('teams.sort-projects'),
      },
    ];
  }

  get hasFilters(): boolean {
    return Boolean(this.search || this.leaderId || this.sortBy !== 'name-asc');
  }

  private normalizeSearch(value: string): string {
    return value
      .normalize('NFKC')
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .trim()
      .toLocaleLowerCase(this.locale.currentLocale);
  }

  get filteredTeams(): TeamListItem[] {
    const query = this.normalizeSearch(this.search);

    const teams = this.allTeams.filter((item) => {
      const searchableFields = [
        item.team.name,
        item.team.description,
        item.leader?.name ?? '',
        ...item.members.map((member) => member.name),
        ...item.projects.map((project) => project.name),
      ];

      const matchesSearch =
        !query ||
        searchableFields.some((value) =>
          this.normalizeSearch(value).includes(query),
        );

      const matchesLeader = !this.leaderId || item.leader?.id === this.leaderId;

      return matchesSearch && matchesLeader;
    });

    const compareNames = (
      first: TeamListItem,
      second: TeamListItem,
    ): number => {
      return (
        first.team.name.localeCompare(
          second.team.name,
          this.locale.currentLocale,
        ) || first.team.id.localeCompare(second.team.id)
      );
    };

    return teams.sort((first, second) => {
      switch (this.sortBy) {
        case 'name-desc':
          return compareNames(second, first);

        case 'members-desc':
          return (
            second.members.length - first.members.length ||
            compareNames(first, second)
          );

        case 'projects-desc':
          return (
            second.projects.length - first.projects.length ||
            compareNames(first, second)
          );

        default:
          return compareNames(first, second);
      }
    });
  }

  get allTeams(): TeamListItem[] {
    const creationState = this.creationState;

    const existingIds = new Set(
      this.args.model.teams.map((item) => item.team.id),
    );

    const createdItems =
      creationState?.model === this.args.model
        ? creationState.items.filter((item) => !existingIds.has(item.team.id))
        : [];

    const baseTeams = [...this.args.model.teams, ...createdItems];

    const editedItems =
      this.editState?.model === this.args.model ? this.editState.items : null;

    return baseTeams
      .map((item) => editedItems?.get(item.team.id) ?? item)
      .filter((item) => !this.deletedTeamIds.has(item.team.id));
  }
  get canEditTeams(): boolean {
    return this.session.isAdmin;
  }

  get isEditing(): boolean {
    return this.editingTeam !== null;
  }

  get isDeleting(): boolean {
    return this.deletingTeam !== null;
  }
  get isTeamActionDisabled(): boolean {
    return this.isEditing || this.isDeleting;
  }

  @action
  updateSearch(value: string): void {
    this.search = value;
  }

  @action
  updateLeader(value: string): void {
    this.leaderId = value;
  }

  @action
  updateSort(value: string): void {
    this.sortBy = value;
  }

  @action
  resetFilters(): void {
    this.search = '';
    this.leaderId = '';
    this.sortBy = 'name-asc';
  }
  @action
  handleTeamCreated(item: TeamListItem): void {
    const previousItems =
      this.creationState?.model === this.args.model
        ? this.creationState.items
        : [];

    this.creationState = {
      model: this.args.model,
      items: [...previousItems, item],
    };

    // Make the newly created team immediately visible.
    this.search = '';
    this.leaderId = '';
    this.sortBy = 'name-asc';
  }

  @action
  startEdit(item: TeamListItem): void {
    if (!this.canEditTeams || this.isEditing || this.isDeleting) {
      return;
    }

    this.editSuccess = false;
    this.deleteSuccess = false;
    this.editingTeam = item;
  }

  @action
  cancelEdit(): void {
    this.editingTeam = null;
  }

  @action
  handleTeamUpdated(item: TeamListItem): void {
    const previousItems =
      this.editState?.model === this.args.model
        ? this.editState.items
        : new Map<string, TeamListItem>();

    const updatedItems = new Map(previousItems);

    updatedItems.set(item.team.id, item);

    this.editState = {
      model: this.args.model,
      items: updatedItems,
    };

    this.editingTeam = null;
    this.editSuccess = true;
  }

  @action
  startDelete(item: TeamListItem): void {
    if (!this.canEditTeams || this.isEditing || this.isDeleting) {
      return;
    }

    this.editSuccess = false;
    this.deleteSuccess = false;
    this.deletingTeam = item;
  }

  @action
  cancelDelete(): void {
    this.deletingTeam = null;
  }

  @action
  handleTeamDeleted(id: string): void {
    const deletedIds = new Set(this.deletedTeamIds);

    deletedIds.add(id);

    this.deletedTeamIds = deletedIds;
    this.deletingTeam = null;
    this.editSuccess = false;
    this.deleteSuccess = true;
  }

  <template>
    <div class="mt-6 min-w-0" data-test-team-list>
      <section
        class="rounded-card border border-border bg-surface p-4"
        data-test-team-filters
      >

        <TeamCreate @model={{@model}} @onCreated={{this.handleTeamCreated}} />
        {{#if this.editingTeam}}
          <TeamEdit
            @item={{this.editingTeam}}
            @model={{@model}}
            @onSaved={{this.handleTeamUpdated}}
            @onCancel={{this.cancelEdit}}
          />
        {{/if}}

        {{#if this.deletingTeam}}
          <TeamDelete
            @item={{this.deletingTeam}}
            @onDeleted={{this.handleTeamDeleted}}
            @onCancel={{this.cancelDelete}}
          />
        {{/if}}

        {{#if this.editSuccess}}
          <p
            class="mb-5 text-sm font-medium text-content"
            role="status"
            data-test-team-edit-success
          >
            {{t "teams.edit.success"}}
          </p>
        {{/if}}
        {{#if this.deleteSuccess}}
          <p
            class="mb-5 text-sm font-medium text-content"
            role="status"
            data-test-team-delete-success
          >
            {{t "teams.delete.success"}}
          </p>
        {{/if}}
        <div class="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Input
            @id="team-search"
            @type="search"
            @label={{t "common.search"}}
            @placeholder={{t "teams.search-placeholder"}}
            @value={{this.search}}
            @onChange={{this.updateSearch}}
            data-test-team-search
          />

          <Select
            @id="team-leader-filter"
            @label={{t "teams.leader-filter"}}
            @value={{this.leaderId}}
            @options={{this.leaderOptions}}
            @onChange={{this.updateLeader}}
            data-test-team-leader-filter
          />

          <Select
            @id="team-sort"
            @label={{t "teams.sort-label"}}
            @value={{this.sortBy}}
            @options={{this.sortOptions}}
            @onChange={{this.updateSort}}
            data-test-team-sort
          />
        </div>

      </section>

      <div class="my-5 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-muted" role="status" data-test-team-result-count>
          {{t "teams.result-count" count=this.filteredTeams.length}}
        </p>

        {{#if this.hasFilters}}
          <Button
            @variant="ghost"
            @size="sm"
            @onClick={{this.resetFilters}}
            data-test-reset-team-filters
          >
            <Icon @name="x" @size="sm" />
            {{t "common.reset"}}
          </Button>
        {{/if}}

      </div>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {{#each this.filteredTeams key="team.id" as |item|}}
          <TeamCard
            @item={{item}}
            @canEdit={{this.canEditTeams}}
            @editDisabled={{this.isTeamActionDisabled}}
            @deleteDisabled={{this.isTeamActionDisabled}}
            @onEdit={{this.startEdit}}
            @onDelete={{this.startDelete}}
          />
        {{else}}
          {{#if this.allTeams.length}}
            <div
              class="rounded-card border border-dashed border-border p-8 text-center sm:col-span-2 xl:col-span-3"
              data-test-team-no-results
            >
              <Icon @name="search" class="mx-auto text-muted" />

              <p class="mt-3 text-sm text-muted">
                {{t "teams.no-results"}}
              </p>

              <Button
                class="mt-4"
                @variant="outline"
                @onClick={{this.resetFilters}}
              >
                {{t "common.reset"}}
              </Button>
            </div>
          {{else}}
            <div
              class="rounded-card border border-dashed border-border p-8 text-center sm:col-span-2 xl:col-span-3"
              data-test-team-empty
            >
              <p class="text-sm text-muted">
                {{t "teams.empty"}}
              </p>
            </div>
          {{/if}}
        {{/each}}

      </div>
    </div>
  </template>
}
