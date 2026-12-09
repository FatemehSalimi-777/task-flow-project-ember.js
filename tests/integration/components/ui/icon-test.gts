import { module, test } from 'qunit';
import { render } from '@ember/test-helpers';
import { setupRenderingTest } from 'taskflow/tests/helpers';
import Icon from 'taskflow/components/ui/icon';

module('Integration | Component | ui/icon', function (hooks) {
  setupRenderingTest(hooks);

  test('it renders the requested icon', async function (assert) {
    await render(<template><Icon @name="plus" data-test-icon /></template>);

    assert.dom('[data-test-icon]').exists();
    assert.dom('[data-test-icon] path').exists({ count: 2 });
  });

  test('it supports custom sizes and classes', async function (assert) {
    await render(
      <template>
        <Icon @name="search" @size="lg" class="text-muted" data-test-icon />
      </template>,
    );

    assert.dom('[data-test-icon]').hasClass('size-6');
    assert.dom('[data-test-icon]').hasClass('text-muted');
  });

  test('it hides decorative icons from assistive technology', async function (assert) {
    await render(<template><Icon @name="check" data-test-icon /></template>);

    assert.dom('[data-test-icon]').hasAttribute('aria-hidden', 'true');

    assert.dom('[data-test-icon]').hasAttribute('focusable', 'false');
  });
});
