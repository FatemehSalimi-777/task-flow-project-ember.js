import { module, test } from 'qunit';
import { fillIn, render } from '@ember/test-helpers';
import { setupRenderingTest } from 'taskflow/tests/helpers';
import { tracked } from '@glimmer/tracking';

import Input from 'taskflow/components/ui/input';

module('Integration | Component | ui/input', function (hooks) {
  setupRenderingTest(hooks);

  const noop = () => {};

  test('it renders label and initial value', async function (assert) {
    await render(
      <template>
        <Input
          @id="project-name"
          @label="Project Name"
          @value="TaskFlow"
          @onChange={{noop}}
          data-test-input
        />
      </template>,
    );

    assert.dom('[data-test-input]').hasValue('TaskFlow');

    assert.dom('label[for="project-name"]').hasText('Project Name');
  });

  test('it updates parent state on input', async function (assert) {
    class State {
      @tracked value = '';
    }

    const state = new State();

    const updateValue = (value: string) => {
      state.value = value;
    };

    await render(
      <template>
        <Input
          @id="project-name"
          @label="Project Name"
          @value={{state.value}}
          @onChange={{updateValue}}
          data-test-input
        />

        <p data-test-value>{{state.value}}</p>
      </template>,
    );

    await fillIn('[data-test-input]', 'New Project');

    assert.strictEqual(state.value, 'New Project');

    assert.dom('[data-test-value]').hasText('New Project');
  });

  test('it renders validation errors and accessibility attributes', async function (assert) {
    await render(
      <template>
        <Input
          @id="email"
          @label="Email"
          @type="email"
          @value=""
          @onChange={{noop}}
          @hint="Enter your email address"
          @error="Email is required"
          data-test-input
        />
      </template>,
    );

    assert.dom('[data-test-input]').hasAttribute('aria-invalid', 'true');

    assert
      .dom('[data-test-input]')
      .hasAttribute('aria-describedby', 'email-hint email-error');

    assert.dom('#email-error').hasText('Email is required');

    assert.dom('#email-hint').hasText('Enter your email address');
  });

  test('it supports disabled and readonly inputs', async function (assert) {
    await render(
      <template>
        <Input
          @id="disabled-input"
          @label="Disabled"
          @value="TaskFlow"
          @onChange={{noop}}
          @disabled={{true}}
          data-test-disabled
        />

        <Input
          @id="readonly-input"
          @label="Read Only"
          @value="TaskFlow"
          @onChange={{noop}}
          @readOnly={{true}}
          data-test-readonly
        />
      </template>,
    );

    assert.dom('[data-test-disabled]').isDisabled();

    assert.dom('[data-test-readonly]').hasAttribute('readonly');
  });
});
