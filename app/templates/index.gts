import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

const STAT_KEYS = [
  'nav.projects',
  'nav.tasks',
  'dashboard.completed',
  'dashboard.overdue',
];

<template>
  <section class="mx-auto max-w-7xl">
    <div
      class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h1 class="text-page-title font-bold text-content" data-test-page-title>
          {{t "nav.dashboard"}}
        </h1>

        <p class="mt-1 text-muted">
          {{t "dashboard.description"}}
        </p>
      </div>

      <LinkTo
        @route="projects"
        class="inline-flex min-h-10 items-center justify-center gap-2 rounded-button bg-brand px-4 py-2 font-medium text-on-brand hover:bg-brand-hover"
      >
        <Icon @name="folder" @size="sm" />
        {{t "dashboard.view-projects"}}
      </LinkTo>
    </div>

    <div class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {{#each STAT_KEYS as |statKey|}}
        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card transition-theme"
        >
          <p class="text-sm text-muted">
            {{t statKey}}
          </p>

          <p class="mt-3 text-3xl font-bold text-content">
            —
          </p>
        </div>
      {{/each}}
    </div>

    <section class="mt-6 rounded-card border border-border bg-surface p-6">
      <h2 class="text-heading font-semibold">
        {{t "dashboard.overview"}}
      </h2>

      <div
        class="flex-center mt-6 min-h-48 flex-col gap-3 rounded-card border border-dashed border-border p-6 text-muted"
      >
        <Icon @name="chart-bar" @size="xl" />

        <p>{{t "dashboard.empty"}}</p>
      </div>
    </section>
  </section>
</template>
