import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

export default class InputPreview extends Component {
  @tracked projectName = '';
  @tracked email = '';
  @tracked submitted = false;

  get projectNameError(): string | undefined {
    if (this.submitted && this.projectName.trim().length < 3) {
      return 'Project name must contain at least 3 characters.';
    }

    return undefined;
  }

  get emailError(): string | undefined {
    if (this.submitted && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      return 'Please enter a valid email address.';
    }

    return undefined;
  }

  @action
  updateProjectName(value: string): void {
    this.projectName = value;
  }

  @action
  updateEmail(value: string): void {
    this.email = value;
  }

  @action
  validate(): void {
    this.submitted = true;
  }

  @action
  reset(): void {
    this.projectName = '';
    this.email = '';
    this.submitted = false;
  }

  <template>
    <section class="mt-6 rounded-card border border-border bg-surface p-6">
      <h2 class="text-heading font-semibold">
        Input Components
      </h2>

      <div class="mt-6 grid gap-5 md:grid-cols-2">
        <Input
          @id="preview-project-name"
          @label="Project Name"
          @value={{this.projectName}}
          @onChange={{this.updateProjectName}}
          @placeholder="Enter project name"
          @hint="Minimum 3 characters"
          @error={{this.projectNameError}}
          @required={{true}}
        />

        <Input
          @id="preview-email"
          @type="email"
          @label="Email Address"
          @value={{this.email}}
          @onChange={{this.updateEmail}}
          @placeholder="example@email.com"
          @error={{this.emailError}}
          @required={{true}}
          autocomplete="email"
        />

        <Input
          @id="preview-disabled"
          @label="Disabled Input"
          @value={{this.projectName}}
          @onChange={{this.updateProjectName}}
          @disabled={{true}}
        />

        <Input
          @id="preview-readonly"
          @label="Read Only Input"
          @value={{this.projectName}}
          @onChange={{this.updateProjectName}}
          @readOnly={{true}}
        />
      </div>

      <div class="mt-6 flex flex-wrap gap-3">
        <Button @onClick={{this.validate}}>
          <Icon @name="check" @size="sm" />
          Validate
        </Button>

        <Button @variant="outline" @onClick={{this.reset}}>
          <Icon @name="x" @size="sm" />
          Reset
        </Button>
      </div>

      <div class="mt-6 rounded-card bg-surface-hover p-4">
        <p class="text-sm text-muted">
          Reactive State
        </p>

        <p class="mt-2">
          Project Name:
          {{this.projectName}}
        </p>

        <p>
          Email:
          {{this.email}}
        </p>
      </div>
    </section>
  </template>
}
