import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

import Textarea from 'taskflow/components/ui/textarea';
import Select, { type SelectOption } from 'taskflow/components/ui/select';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

const PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'review', label: 'In Review' },
  { value: 'completed', label: 'Completed' },
  {
    value: 'archived',
    label: 'Archived',
    disabled: true,
  },
];

export default class FormPreview extends Component {
  @tracked description = '';
  @tracked priority = '';
  @tracked status = 'todo';
  @tracked submitted = false;

  priorityOptions = PRIORITY_OPTIONS;
  statusOptions = STATUS_OPTIONS;

  get descriptionError(): string | undefined {
    if (this.submitted && this.description.trim().length < 10) {
      return 'Description must contain at least 10 characters.';
    }

    return undefined;
  }

  get priorityError(): string | undefined {
    if (this.submitted && !this.priority) {
      return 'Please select a priority.';
    }

    return undefined;
  }

  @action
  updateDescription(value: string): void {
    this.description = value;
  }

  @action
  updatePriority(value: string): void {
    this.priority = value;
  }

  @action
  updateStatus(value: string): void {
    this.status = value;
  }

  @action
  validate(): void {
    this.submitted = true;
  }

  @action
  reset(): void {
    this.description = '';
    this.priority = '';
    this.status = 'todo';
    this.submitted = false;
  }

  <template>
    <section class="mt-6 rounded-card border border-border bg-surface p-6">
      <h2 class="text-heading font-semibold">
        Form Components
      </h2>

      <div class="mt-6">
        <Textarea
          @id="preview-description"
          @label="Project Description"
          @value={{this.description}}
          @onChange={{this.updateDescription}}
          @placeholder="Enter project description..."
          @rows={{4}}
          @maxLength={{200}}
          @showCount={{true}}
          @required={{true}}
          @error={{this.descriptionError}}
          @hint="Minimum 10 characters"
        />
      </div>

      <div class="mt-5 grid gap-5 md:grid-cols-2">
        <Select
          @id="preview-priority"
          @label="Priority"
          @value={{this.priority}}
          @options={{this.priorityOptions}}
          @onChange={{this.updatePriority}}
          @placeholder="Select priority"
          @required={{true}}
          @error={{this.priorityError}}
        />

        <Select
          @id="preview-status"
          @label="Status"
          @value={{this.status}}
          @options={{this.statusOptions}}
          @onChange={{this.updateStatus}}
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
        <p class="font-medium">Reactive State</p>

        <div class="mt-3 space-y-2 text-sm text-muted">
          <p>Description: {{this.description}}</p>
          <p>Priority: {{this.priority}}</p>
          <p>Status: {{this.status}}</p>
        </div>
      </div>
    </section>
  </template>
}
