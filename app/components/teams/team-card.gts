import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';
import { LinkTo } from '@ember/routing';

import Icon from 'taskflow/components/ui/icon';
import Button from 'taskflow/components/ui/button';

import type { User } from 'taskflow/types/entities';
import type { TeamListItem } from 'taskflow/types/teams';

interface TeamCardSignature {
  Args: {
    item: TeamListItem;
    canEdit: boolean;
    editDisabled: boolean;
    onEdit: (item: TeamListItem) => void;
    deleteDisabled: boolean;
    onDelete: (item: TeamListItem) => void;
  };
}
function previewMembers(members: readonly User[]): User[] {
  return members.slice(0, 3);
}

function remainingMembers(members: readonly User[]): number {
  return Math.max(0, members.length - 3);
}

const TeamCard: TOC<TeamCardSignature> = <template>
  <article
    class="flex min-w-0 flex-col rounded-card border border-border bg-surface p-5 shadow-card transition-theme"
    data-test-team-card={{@item.team.id}}
  >
    <div class="flex items-start gap-3">
      <div
        class="flex-center size-11 shrink-0 rounded-card bg-info-soft text-info"
        aria-hidden="true"
      >
        <Icon @name="user" />
      </div>

      <div class="min-w-0 flex-1">
        <h2
          class="font-semibold text-content [overflow-wrap:anywhere]"
          data-test-team-name
        >
          {{@item.team.name}}
        </h2>

        <p
          class="mt-2 text-sm text-muted [overflow-wrap:anywhere]"
          data-test-team-description
        >
          {{#if @item.team.description}}
            {{@item.team.description}}
          {{else}}
            {{t "teams.no-description"}}
          {{/if}}
        </p>
      </div>
    </div>

    <div class="mt-4 border-t border-border pt-4">
      <p class="text-xs text-muted">
        {{t "teams.leader"}}
      </p>

      <p
        class="mt-1 text-sm font-medium text-content [overflow-wrap:anywhere]"
        data-test-team-leader
      >
        {{#if @item.leader}}
          {{@item.leader.name}}
        {{else}}
          {{t "teams.unknown-leader"}}
        {{/if}}
      </p>
    </div>

    <div class="mt-4">
      <p class="mb-2 text-xs text-muted">
        {{t "teams.members"}}
      </p>

      <div class="flex flex-wrap gap-2">
        {{#each (previewMembers @item.members) key="id" as |member|}}
          <span
            class="max-w-full rounded-full bg-surface-hover px-2.5 py-1 text-xs text-content [overflow-wrap:anywhere]"
            data-test-team-member={{member.id}}
          >
            {{member.name}}
          </span>
        {{else}}
          <p class="text-xs text-muted">
            {{t "teams.no-members"}}
          </p>
        {{/each}}

        {{#if (remainingMembers @item.members)}}
          <span
            class="rounded-full bg-info-soft px-2.5 py-1 text-xs text-info"
            data-test-team-more-members
          >
            {{t "teams.more-members" count=(remainingMembers @item.members)}}
          </span>
        {{/if}}
      </div>
    </div>

    <div class="mt-auto pt-5">
      <div class="flex flex-wrap gap-2 text-xs">
        <span
          class="rounded-full bg-info-soft px-3 py-1 text-info"
          data-test-team-member-count
        >
          {{t "teams.member-count" count=@item.members.length}}
        </span>

        <span
          class="rounded-full bg-surface-hover px-3 py-1 text-content"
          data-test-team-project-count
        >
          {{t "teams.project-count" count=@item.projects.length}}
        </span>
      </div>

      {{#if @item.missingMemberCount}}
        <p class="mt-3 text-xs text-warning" data-test-team-missing-members>
          {{t "teams.missing-member-count" count=@item.missingMemberCount}}
        </p>
      {{/if}}
    </div>
    <LinkTo
      @route="team-details"
      @model={{@item.team.id}}
      class="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-view-team={{@item.team.id}}
    >
      <Icon @name="user" @size="sm" />
      {{t "teams.details.view"}}
    </LinkTo>
    {{#if @canEdit}}
      <div
        class="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4"
      >
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{@editDisabled}}
          @onClick={{fn @onEdit @item}}
          data-test-edit-team={{@item.team.id}}
        >
          <Icon @name="pencil" @size="sm" />
          {{t "common.edit"}}
        </Button>

        <Button
          @variant="danger"
          @size="sm"
          @disabled={{@deleteDisabled}}
          @onClick={{fn @onDelete @item}}
          data-test-delete-team={{@item.team.id}}
        >
          <Icon @name="trash-2" @size="sm" />
          {{t "common.delete"}}
        </Button>
      </div>
    {{/if}}
  </article>
</template>;

export default TeamCard;
