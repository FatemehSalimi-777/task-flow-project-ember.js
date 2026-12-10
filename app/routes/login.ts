import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type RouterService from '@ember/routing/router-service';
import type SessionService from 'taskflow/services/session';

export default class LoginRoute extends Route {
  @service declare router: RouterService;
  @service declare session: SessionService;

  override beforeModel(): void {
    if (this.session.isAuthenticated) {
      void this.router.replaceWith('index');
    }
  }
}
