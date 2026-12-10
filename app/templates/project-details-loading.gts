import { t } from 'ember-intl';

<template>
  <section
    class="mx-auto max-w-7xl"
    aria-busy="true"
    data-test-project-details-loading
  >
    <h1 class="text-page-title font-bold text-content">
      {{t "projects.details.title"}}
    </h1>

    <div class="flex-center min-h-64 flex-col gap-4" role="status">
      <span
        class="size-8 rounded-full border-4 border-brand border-e-transparent motion-safe:animate-spin"
        aria-hidden="true"
      ></span>

      <p class="text-sm text-muted">
        {{t "common.loading"}}
      </p>
    </div>
  </section>
</template>
