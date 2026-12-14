import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { TeamDetailsModel } from 'taskflow/types/team-details';
import TeamOverview from 'taskflow/components/teams/team-overview';
import TeamMembers from 'taskflow/components/teams/team-members';
import TeamProjects from 'taskflow/components/teams/team-projects';

interface TeamDetailsSignature {
  Args: {
    model: TeamDetailsModel;
  };
}

const TeamDetailsPage: TOC<TeamDetailsSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <LinkTo
      @route="team"
      class="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-team-details-back
    >
      <Icon @name="user" @size="sm" />
      {{t "teams.details.back"}}
    </LinkTo>

    {{#let @model.details as |details|}}
      {{#if details}}
        <div class="mt-5 min-w-0" data-test-team-details>
          <h1
            class="break-words text-page-title font-bold text-content"
            data-test-page-title
            data-test-team-details-name
          >
            {{details.team.name}}
          </h1>

          <p class="mt-2 whitespace-pre-wrap break-words text-muted">
            {{#if details.team.description}}
              {{details.team.description}}
            {{else}}
              {{t "teams.no-description"}}
            {{/if}}
          </p>
        </div>
        <TeamOverview @item={{details}} />
        <TeamMembers @item={{details}} />
        <TeamProjects @item={{details}} />
      {{else}}
        <div
          class="mt-6 rounded-card border border-danger bg-danger-soft p-4 text-sm text-danger"
          role="alert"
          data-test-team-details-error
        >
          {{t @model.errorKey}}
        </div>
      {{/if}}
    {{/let}}
  </section>
</template>;

export default TeamDetailsPage;
