import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import CalendarView from 'taskflow/components/calendar/calendar-view';
import Icon from 'taskflow/components/ui/icon';

import type { CalendarModel } from 'taskflow/types/calendar';

interface CalendarSignature {
  Args: {
    model: CalendarModel | null;
  };
}

const CalendarPage: TOC<CalendarSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <div>
      <h1 class="text-page-title font-bold text-content" data-test-page-title>
        {{t "nav.calendar"}}
      </h1>

      <p class="mt-1 text-muted">
        {{t "calendar.description"}}
      </p>
    </div>

    {{#if @model}}
      <CalendarView @events={{@model.events}} />
    {{else}}
      <div
        class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-calendar-error
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="info" @size="lg" />

          <p class="font-semibold">
            {{t "calendar.load-error"}}
          </p>
        </div>

        <p class="mt-3 text-sm text-content">
          {{t "dashboard.retry-message"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default CalendarPage;
