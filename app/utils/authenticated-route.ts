import Route from '@ember/routing/route';
import { service } from '@ember/service';

import type RouterService from '@ember/routing/router-service';
import type SessionService from 'taskflow/services/session';

export default class AuthenticatedRoute extends Route {
  @service declare session: SessionService;
  @service declare router: RouterService;

  override beforeModel(): void {
    if (!this.session.isAuthenticated) {
      void this.router.replaceWith('login');

      return;
    }

    if (!this.session.canAccess(this.routeName)) {
      void this.router.replaceWith('forbidden');
    }
  }
}
