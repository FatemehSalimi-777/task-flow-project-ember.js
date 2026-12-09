import { module, test } from 'qunit';
import { fillIn, render } from '@ember/test-helpers';
import { setupRenderingTest } from 'taskflow/tests/helpers';
import { tracked } from '@glimmer/tracking';

import Textarea from 'taskflow/components/ui/textarea';

module('Integration | Component | ui/textarea', function (hooks) {
  setupRenderingTest(hooks);

  const noop = () => {};

  test('it renders initial value and label', async function (assert) {
    await render(
      <template>
        <Textarea
          @id="description"
          @label="Description"
          @value="TaskFlow Project"
          @onChange={{noop}}
          data-test-textarea
        />
      </template>,
    );

    assert.dom('[data-test-textarea]').hasValue('TaskFlow Project');

    assert.dom('label[for="description"]').hasText('Description');
  });

  test('it updates parent state and character count', async function (assert) {
    class State {
      @tracked value = '';
    }

    const state = new State();

    const updateValue = (value: string) => {
      state.value = value;
    };

    await render(
      <template>
        <Textarea
          @id="description"
          @label="Description"
          @value={{state.value}}
          @onChange={{updateValue}}
          @maxLength={{100}}
          @showCount={{true}}
          data-test-textarea
        />
      </template>,
    );

    await fillIn('[data-test-textarea]', 'Hello');

    assert.strictEqual(state.value, 'Hello');

    assert.dom('#description-count').hasText('5 / 100');
  });

  test('it renders validation errors', async function (assert) {
    await render(
      <template>
        <Textarea
          @id="description"
          @label="Description"
          @value=""
          @onChange={{noop}}
          @error="Description is required"
          data-test-textarea
        />
      </template>,
    );

    assert.dom('[data-test-textarea]').hasAttribute('aria-invalid', 'true');

    assert.dom('#description-error').hasText('Description is required');
  });

  test('it supports rows and maximum length', async function (assert) {
    await render(
      <template>
        <Textarea
          @id="description"
          @label="Description"
          @value=""
          @onChange={{noop}}
          @rows={{6}}
          @maxLength={{200}}
          data-test-textarea
        />
      </template>,
    );

    assert.dom('[data-test-textarea]').hasAttribute('rows', '6');

    assert.dom('[data-test-textarea]').hasAttribute('maxlength', '200');
  });

  test('it supports disabled state', async function (assert) {
    await render(
      <template>
        <Textarea
          @id="description"
          @label="Description"
          @value=""
          @onChange={{noop}}
          @disabled={{true}}
          data-test-textarea
        />
      </template>,
    );

    assert.dom('[data-test-textarea]').isDisabled();
  });
});
