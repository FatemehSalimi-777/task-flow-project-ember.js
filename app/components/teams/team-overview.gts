import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { TeamListItem } from 'taskflow/types/teams';

interface TeamOverviewSignature {
  Args: {
    item: TeamListItem;
  };
}

const TeamOverview: TOC<TeamOverviewSignature> = <template>
  <section class="mt-6" data-test-team-overview>
    <h2 class="mb-4 text-lg font-semibold text-content">
      {{t "teams.details.overview"}}
    </h2>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article
        class="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
        data-test-team-overview-leader
      >
        <div class="flex items-center gap-3">
          <div
            class="flex-center size-11 shrink-0 rounded-card bg-info-soft text-info"
          >
            <Icon @name="user" />
          </div>

          <p class="text-sm text-muted">
            {{t "teams.leader"}}
          </p>
        </div>

        <p
          class="mt-4 break-words text-lg font-semibold text-content"
          data-test-team-overview-leader-name
        >
          {{#if @item.leader}}
            {{@item.leader.name}}
          {{else}}
            {{t "teams.unknown-leader"}}
          {{/if}}
        </p>
      </article>

      <article
        class="rounded-card border border-border bg-surface p-5 shadow-card"
        data-test-team-overview-members
      >
        <div class="flex items-center gap-3">
          <div
            class="flex-center size-11 shrink-0 rounded-card bg-info-soft text-info"
          >
            <Icon @name="user" />
          </div>

          <p class="text-sm text-muted">
            {{t "teams.details.total-members"}}
          </p>
        </div>

        <p
          class="mt-4 text-2xl font-bold text-content"
          data-test-team-overview-member-count
        >
          {{@item.members.length}}
        </p>
      </article>

      <article
        class="rounded-card border border-border bg-surface p-5 shadow-card"
        data-test-team-overview-projects
      >
        <div class="flex items-center gap-3">
          <div
            class="flex-center size-11 shrink-0 rounded-card bg-info-soft text-info"
          >
            <Icon @name="folder" />
          </div>

          <p class="text-sm text-muted">
            {{t "teams.details.total-projects"}}
          </p>
        </div>

        <p
          class="mt-4 text-2xl font-bold text-content"
          data-test-team-overview-project-count
        >
          {{@item.projects.length}}
        </p>
      </article>

      <article
        class="rounded-card border border-border bg-surface p-5 shadow-card"
        data-test-team-overview-missing-members
      >
        <div class="flex items-center gap-3">
          <div
            class="flex-center size-11 shrink-0 rounded-card bg-surface-hover text-warning"
          >
            <Icon @name="user" />
          </div>

          <p class="text-sm text-muted">
            {{t "teams.details.unresolved-members"}}
          </p>
        </div>

        <p
          class="mt-4 text-2xl font-bold text-content"
          data-test-team-overview-missing-count
        >
          {{@item.missingMemberCount}}
        </p>
      </article>
    </div>

    {{#if @item.missingMemberCount}}
      <div
        class="mt-4 rounded-card border border-border bg-surface p-4 text-sm text-warning"
        role="status"
        data-test-team-overview-warning
      >
        {{t "teams.missing-member-count" count=@item.missingMemberCount}}
      </div>
    {{/if}}
  </section>
</template>;

export default TeamOverview;
