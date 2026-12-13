import { t } from 'ember-intl';

<template>
  <section class="mx-auto max-w-7xl">
    <h1 class="text-page-title font-bold text-content">
      {{t "nav.team"}}
    </h1>

    <div
      class="mt-6 flex items-center justify-center gap-3 rounded-card border border-border bg-surface p-8"
      role="status"
      data-test-team-loading
    >
      <span
        class="size-5 rounded-full border-2 border-brand border-e-transparent motion-safe:animate-spin"
        aria-hidden="true"
      ></span>

      <span class="text-sm text-muted">
        {{t "common.loading"}}
      </span>
    </div>
  </section>
</template>
