import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { TeamListItem } from 'taskflow/types/teams';
import type { User } from 'taskflow/types/entities';

interface TeamMembersSignature {
  Args: {
    item: TeamListItem;
  };
}

function roleKey(role: User['role']): string {
  return `role.${role}`;
}

function memberStatusKey(active: boolean): string {
  return active
    ? 'teams.details.member-active'
    : 'teams.details.member-inactive';
}

function isLeader(memberId: string, leaderId: string): boolean {
  return memberId === leaderId;
}

const TeamMembers: TOC<TeamMembersSignature> = <template>
  <section
    class="mt-6 rounded-card border border-border bg-surface p-6 shadow-card"
    data-test-team-members
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-semibold text-content">
        {{t "teams.details.members"}}
      </h2>

      <span class="text-sm text-muted">
        {{t "teams.member-count" count=@item.members.length}}
      </span>
    </div>

    <div class="mt-4 divide-y divide-border">
      {{#each @item.members key="id" as |member|}}
        <article
          class="flex flex-wrap items-center gap-3 py-4"
          data-test-team-member={{member.id}}
        >
          <div
            class="flex-center size-11 shrink-0 rounded-full bg-surface-hover text-brand"
          >
            <Icon @name="user" @size="sm" />
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="break-words text-sm font-medium text-content">
                {{member.name}}
              </p>

              {{#if (isLeader member.id @item.team.leaderId)}}
                <span
                  class="rounded-full bg-info-soft px-2 py-1 text-xs text-info"
                  data-test-team-member-leader
                >
                  {{t "teams.create.leader-badge"}}
                </span>
              {{/if}}
            </div>

            <p class="mt-1 break-all text-xs text-muted">
              {{member.email}}
            </p>

            <div class="mt-2 flex flex-wrap gap-2">
              <span
                class="rounded-full bg-surface-hover px-2.5 py-1 text-xs text-content"
                data-test-team-member-role
              >
                {{t (roleKey member.role)}}
              </span>

              <span
                class="rounded-full bg-surface-hover px-2.5 py-1 text-xs text-muted"
                data-test-team-member-status
              >
                {{t (memberStatusKey member.active)}}
              </span>
            </div>
          </div>
        </article>
      {{else}}
        <p
          class="py-8 text-center text-sm text-muted"
          data-test-team-members-empty
        >
          {{t "teams.details.no-members"}}
        </p>
      {{/each}}
    </div>
  </section>
</template>;

export default TeamMembers;
