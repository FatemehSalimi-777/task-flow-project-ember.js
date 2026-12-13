import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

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
      <div class="mt-6" data-test-team-list>
        <p class="mb-4 text-sm text-muted" data-test-team-result-count>
          {{t "teams.result-count" count=@model.teams.length}}
        </p>

        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {{#each @model.teams key="team.id" as |item|}}
            <article
              class="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              data-test-team-card={{item.team.id}}
            >
              <h2
                class="font-semibold text-content [overflow-wrap:anywhere]"
                data-test-team-name
              >
                {{item.team.name}}
              </h2>

              <p
                class="mt-2 text-sm text-muted [overflow-wrap:anywhere]"
                data-test-team-description
              >
                {{item.team.description}}
              </p>

              <div class="mt-4 border-t border-border pt-4">
                <p class="text-xs text-muted">
                  {{t "teams.leader"}}
                </p>

                <p
                  class="mt-1 text-sm font-medium text-content [overflow-wrap:anywhere]"
                  data-test-team-leader
                >
                  {{#if item.leader}}
                    {{item.leader.name}}
                  {{else}}
                    {{t "teams.unknown-leader"}}
                  {{/if}}
                </p>
              </div>

              <div class="mt-4 flex flex-wrap gap-2 text-xs">
                <span
                  class="rounded-full bg-info-soft px-3 py-1 text-info"
                  data-test-team-member-count
                >
                  {{t "teams.member-count" count=item.members.length}}
                </span>

                <span
                  class="rounded-full bg-surface-hover px-3 py-1 text-content"
                  data-test-team-project-count
                >
                  {{t "teams.project-count" count=item.projects.length}}
                </span>
              </div>

              {{#if item.missingMemberCount}}
                <p
                  class="mt-3 text-xs text-warning"
                  data-test-team-missing-members
                >
                  {{t
                    "teams.missing-member-count"
                    count=item.missingMemberCount
                  }}
                </p>
              {{/if}}
            </article>
          {{else}}
            <div
              class="rounded-card border border-dashed border-border p-8 text-center sm:col-span-2 xl:col-span-3"
              data-test-team-empty
            >
              <p class="text-sm text-muted">
                {{t "teams.empty"}}
              </p>
            </div>
          {{/each}}
        </div>
      </div>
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
