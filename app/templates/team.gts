import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import TeamList from 'taskflow/components/teams/team-list';

import type { TeamsModel } from 'taskflow/types/teams';

interface TeamPageSignature {
  Args: {
    model: TeamsModel | null;
  };
}

const TeamPage: TOC<TeamPageSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <header>
      <h1 class="text-page-title font-bold text-content" data-test-page-title>
        {{t "nav.team"}}
      </h1>

      <p class="mt-2 text-sm text-muted">
        {{t "teams.description"}}
      </p>
    </header>

    {{#if @model}}
      <TeamList @model={{@model}} />
    {{else}}
      <div
        class="mt-6 rounded-card border border-danger bg-danger-soft p-4 text-sm text-danger"
        role="alert"
        data-test-team-error
      >
        {{t "teams.load-error"}}
      </div>
    {{/if}}
  </section>
</template>;

export default TeamPage;
