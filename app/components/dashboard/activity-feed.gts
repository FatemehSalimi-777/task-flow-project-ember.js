import type { TOC } from '@ember/component/template-only';
import { formatDate } from 'ember-intl';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

import type { DashboardActivity } from 'taskflow/types/dashboard';

interface ActivityFeedSignature {
  Args: {
    activities: DashboardActivity[];
  };
}

const ActivityFeed: TOC<ActivityFeedSignature> = <template>
  <section
    class="rounded-card border border-border bg-surface p-6 shadow-card"
    data-test-recent-activity
  >
    <div class="flex items-center justify-between">
      <h2 class="font-semibold text-content">
        {{t "dashboard.recent-activity"}}
      </h2>

      <Icon @name="bell" class="text-brand" />
    </div>

    <div class="mt-5 flex flex-col divide-y divide-border">
      {{#each @activities as |item|}}
        <article
          class="flex gap-3 py-4 first:pt-0 last:pb-0"
          data-test-activity-item={{item.id}}
        >
          <div
            class="flex-center size-9 shrink-0 rounded-full bg-surface-hover text-brand"
          >
            <Icon @name={{item.iconName}} @size="sm" />
          </div>

          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium text-content">
              {{t
                item.actionKey
                user=(if
                  item.userName item.userName (t "dashboard.unknown-user")
                )
                entity=(if
                  item.entityName item.entityName (t "dashboard.unknown-entity")
                )
              }}
            </p>

            <p class="mt-1 text-xs text-muted">
              {{t item.entityTypeKey}}

              {{#if item.projectName}}
                ·
                {{item.projectName}}
              {{/if}}
            </p>

            <time
              class="mt-1 block text-xs text-muted"
              datetime={{item.createdAtIso}}
            >
              {{formatDate item.createdAt}}
            </time>
          </div>
        </article>
      {{else}}
        <p class="py-8 text-center text-sm text-muted">
          {{t "dashboard.no-recent-activity"}}
        </p>
      {{/each}}
    </div>
  </section>
</template>;

export default ActivityFeed;
