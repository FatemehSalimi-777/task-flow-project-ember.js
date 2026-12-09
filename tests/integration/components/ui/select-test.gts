import { module, test } from 'qunit';
import { render, select } from '@ember/test-helpers';
import { setupRenderingTest } from 'taskflow/tests/helpers';
import { tracked } from '@glimmer/tracking';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

const OPTIONS: SelectOption[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  {
    value: 'urgent',
    label: 'Urgent',
    disabled: true,
  },
];

module('Integration | Component | ui/select', function (hooks) {
  setupRenderingTest(hooks);

  const noop = () => {};

  test('it renders options and selected value', async function (assert) {
    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value="medium"
          @options={{OPTIONS}}
          @onChange={{noop}}
          data-test-select
        />
      </template>,
    );

    assert.dom('[data-test-select] option').exists({ count: 4 });

    assert.dom('[data-test-select]').hasValue('medium');
  });

  test('it renders a placeholder', async function (assert) {
    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value=""
          @options={{OPTIONS}}
          @onChange={{noop}}
          @placeholder="Select priority"
          data-test-select
        />
      </template>,
    );

    assert
      .dom('[data-test-select] option[value=""]')
      .hasText('Select priority');

    assert.dom('[data-test-select]').hasValue('');
  });

  test('it updates parent state on selection', async function (assert) {
    class State {
      @tracked value = 'low';
    }

    const state = new State();

    const updateValue = (value: string) => {
      state.value = value;
    };

    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value={{state.value}}
          @options={{OPTIONS}}
          @onChange={{updateValue}}
          data-test-select
        />

        <p data-test-value>{{state.value}}</p>
      </template>,
    );

    await select('[data-test-select]', 'high');

    assert.strictEqual(state.value, 'high');

    assert.dom('[data-test-value]').hasText('high');
  });

  test('it supports disabled options', async function (assert) {
    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value="low"
          @options={{OPTIONS}}
          @onChange={{noop}}
          data-test-select
        />
      </template>,
    );

    assert
      .dom('[data-test-select] option[value="urgent"]')
      .hasAttribute('disabled');
  });

  test('it renders validation errors', async function (assert) {
    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value=""
          @options={{OPTIONS}}
          @onChange={{noop}}
          @error="Priority is required"
          data-test-select
        />
      </template>,
    );

    assert.dom('[data-test-select]').hasAttribute('aria-invalid', 'true');

    assert.dom('#priority-error').hasText('Priority is required');
  });

  test('it supports disabled state', async function (assert) {
    await render(
      <template>
        <Select
          @id="priority"
          @label="Priority"
          @value="low"
          @options={{OPTIONS}}
          @onChange={{noop}}
          @disabled={{true}}
          data-test-select
        />
      </template>,
    );

    assert.dom('[data-test-select]').isDisabled();
  });
});
