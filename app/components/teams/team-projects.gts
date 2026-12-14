import type { TOC } from '@ember/component/template-only';
import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { TeamListItem } from 'taskflow/types/teams';
import type { Project } from 'taskflow/types/entities';

interface TeamProjectsSignature {
  Args: {
    item: TeamListItem;
  };
}

function statusKey(status: Project['status']): string {
  return `projects.status.${status}`;
}

function priorityKey(priority: Project['priority']): string {
  return `projects.priority.${priority}`;
}

const TeamProjects: TOC<TeamProjectsSignature> = <template>
  <section
    class="mt-6 rounded-card border border-border bg-surface p-6 shadow-card"
    data-test-team-projects
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-semibold text-content">
        {{t "teams.details.projects"}}
      </h2>

      <span class="text-sm text-muted">
        {{t "teams.project-count" count=@item.projects.length}}
      </span>
    </div>

    <div class="mt-4 divide-y divide-border">
      {{#each @item.projects key="id" as |project|}}
        <article class="py-4" data-test-team-project={{project.id}}>
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="break-words font-medium text-content">
                {{project.name}}
              </h3>

              <p
                class="mt-1 whitespace-pre-wrap break-words text-sm text-muted"
              >
                {{#if project.description}}
                  {{project.description}}
                {{else}}
                  {{t "projects.no-description"}}
                {{/if}}
              </p>
            </div>

            <span
              class="rounded-full bg-surface-hover px-3 py-1 text-xs text-content"
              data-test-team-project-status
            >
              {{t (statusKey project.status)}}
            </span>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span class="text-xs text-muted" data-test-team-project-priority>
              {{t "projects.priority"}}:
              {{t (priorityKey project.priority)}}
            </span>

            <LinkTo
              @route="project-details"
              @model={{project.id}}
              class="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
              data-test-team-project-view={{project.id}}
            >
              <Icon @name="folder" @size="sm" />
              {{t "projects.details.view"}}
            </LinkTo>
          </div>
        </article>
      {{else}}
        <p
          class="py-8 text-center text-sm text-muted"
          data-test-team-projects-empty
        >
          {{t "teams.details.no-projects"}}
        </p>
      {{/each}}
    </div>
  </section>
</template>;

export default TeamProjects;
