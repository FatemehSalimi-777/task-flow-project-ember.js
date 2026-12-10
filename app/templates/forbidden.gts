import { LinkTo } from '@ember/routing';
import { t } from 'ember-intl';

import Icon from 'taskflow/components/ui/icon';

<template>
  <section
    class="flex min-h-96 flex-col items-center justify-center gap-5 text-center"
    data-test-forbidden
  >
    <div class="flex-center size-20 rounded-full bg-danger-soft text-danger">
      <Icon @name="info" @size="xl" />
    </div>

    <p class="text-5xl font-bold text-content">
      403
    </p>

    <h1 class="text-2xl font-semibold text-content">
      {{t "auth.forbidden-title"}}
    </h1>

    <p class="text-muted">
      {{t "auth.forbidden-description"}}
    </p>

    <LinkTo
      @route="index"
      class="rounded-button bg-brand px-5 py-3 text-sm font-medium text-on-brand hover:bg-brand-hover"
    >
      {{t "auth.back-dashboard"}}
    </LinkTo>
  </section>
</template>
