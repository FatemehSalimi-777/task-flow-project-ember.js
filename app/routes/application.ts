import Route from '@ember/routing/route';
import { service } from '@ember/service';
import type { Registry as Services } from '@ember/service';

import translationsEn from 'virtual:ember-intl/translations/en-us';
import translationsFa from 'virtual:ember-intl/translations/fa-ir';

export default class ApplicationRoute extends Route {
  @service declare intl: Services['intl'];
  @service declare locale: Services['locale'];
  @service declare session: Services['session'];

  override beforeModel(): void {
    this.intl.addTranslations('en-us', translationsEn);
    this.intl.addTranslations('fa-ir', translationsFa);

    this.locale.initialize();
    this.session.restore();
  }
}
