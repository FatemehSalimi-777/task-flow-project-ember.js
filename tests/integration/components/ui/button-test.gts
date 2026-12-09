import { module, test } from 'qunit';
import { click, render } from '@ember/test-helpers';
import { setupRenderingTest } from 'taskflow/tests/helpers';
import Button from 'taskflow/components/ui/button';

module('Integration | Component | ui/button', function (hooks) {
  setupRenderingTest(hooks);

  test('it renders yielded content', async function (assert) {
    await render(
      <template>
        <Button data-test-button>
          Create Project
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').exists();

    assert.dom('[data-test-button]').hasText('Create Project');
  });

  test('it uses default variant and type', async function (assert) {
    await render(
      <template>
        <Button data-test-button>
          Save
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').hasClass('bg-brand');

    assert.dom('[data-test-button]').hasAttribute('type', 'button');
  });

  test('it supports custom variants', async function (assert) {
    await render(
      <template>
        <Button @variant="danger" data-test-button>
          Delete
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').hasClass('bg-danger-soft');
  });

  test('it supports custom sizes', async function (assert) {
    await render(
      <template>
        <Button @size="lg" data-test-button>
          Large Button
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').hasClass('min-h-12');
  });

  test('it supports disabled state', async function (assert) {
    await render(
      <template>
        <Button @disabled={{true}} data-test-button>
          Disabled
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').isDisabled();
  });

  test('it supports loading state', async function (assert) {
    await render(
      <template>
        <Button @loading={{true}} data-test-button>
          Loading
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').isDisabled();

    assert.dom('[data-test-button]').hasAttribute('aria-busy', 'true');

    assert.dom('[data-test-button] span[aria-hidden="true"]').exists();
  });

  test('it supports full width', async function (assert) {
    await render(
      <template>
        <Button @fullWidth={{true}} data-test-button>
          Full Width
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').hasClass('w-full');
  });

  test('it forwards HTML attributes', async function (assert) {
    await render(
      <template>
        <Button id="save-button" aria-label="Save Project" data-test-button>
          Save Project
        </Button>
      </template>,
    );

    assert.dom('[data-test-button]').hasAttribute('id', 'save-button');

    assert.dom('[data-test-button]').hasAttribute('aria-label', 'Save Project');
  });

  test('it calls the onClick callback', async function (assert) {
    let clickCount = 0;

    const handleClick = () => {
      clickCount++;
    };

    await render(
      <template>
        <Button @onClick={{handleClick}} data-test-button>
          Click Me
        </Button>
      </template>,
    );

    await click('[data-test-button]');

    assert.strictEqual(clickCount, 1);
  });
});
