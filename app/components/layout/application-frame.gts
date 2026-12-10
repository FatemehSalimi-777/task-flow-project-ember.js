import Component from '@glimmer/component';
import { service } from '@ember/service';

import type SessionService from 'taskflow/services/session';

import AppShell from 'taskflow/components/layout/app-shell';

interface ApplicationFrameSignature {
  Blocks: {
    default: [];
  };
}

export default class ApplicationFrame extends Component<ApplicationFrameSignature> {
  @service declare session: SessionService;

  <template>
    {{#if this.session.isAuthenticated}}
      <AppShell>
        {{yield}}
      </AppShell>
    {{else}}
      {{yield}}
    {{/if}}
  </template>
}
