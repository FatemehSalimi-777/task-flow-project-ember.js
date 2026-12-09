import { t } from 'ember-intl';

<template>
  <section class="mx-auto max-w-7xl">
    <h1 class="text-page-title font-bold text-content" data-test-page-title>
      {{t "nav.calendar"}}
    </h1>

    <div class="mt-6 rounded-card border border-border bg-surface p-6">
      <p class="text-muted">
        {{t "pages.description" page=(t "nav.calendar")}}
      </p>
    </div>
  </section>
</template>
