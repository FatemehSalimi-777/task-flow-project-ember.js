import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import type { TaskListItem } from 'taskflow/types/tasks';

import {
  TASK_CASCADE_RESOURCES,
  getTaskDeletionPlan,
  countTaskDependencies,
  isSameTaskDeletionPlan,
  type TaskDeletionPlan,
} from 'taskflow/utils/task-cascade-delete';
import {
  canPerformTaskAction,
  isTaskProjectWritable,
} from 'taskflow/utils/task-permissions';

interface TaskDeleteSignature {
  Args: {
    item: TaskListItem;
    onDeleted: (id: string) => void;
    onCancel: () => void;
  };
}

export default class TaskDelete extends Component<TaskDeleteSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked deletionPlan: TaskDeletionPlan | null = null;

  @tracked isSaving = false;
  @tracked errorKey = '';
  @tracked requiresReload = false;

  get canDelete(): boolean {
    return canPerformTaskAction(this.session.user?.role, 'delete');
  }

  get isConfirmDisabled(): boolean {
    return !this.canDelete || this.isSaving || this.requiresReload;
  }

  get confirmLabelKey(): string {
    return this.deletionPlan ? 'tasks.delete.permanent' : 'tasks.delete.review';
  }

  get deletionRows(): {
    labelKey: string;
    count: number;
  }[] {
    const plan = this.deletionPlan;

    if (!plan) {
      return [];
    }

    return [
      {
        labelKey: 'tasks.delete.task',
        count: 1,
      },

      ...TASK_CASCADE_RESOURCES.map((resource) => ({
        labelKey: `projects.cascade.${resource}`,
        count: plan[resource].length,
      })),
    ];
  }

  get totalDeletionCount(): number {
    return this.deletionPlan ? 1 + countTaskDependencies(this.deletionPlan) : 0;
  }

  private canContinue(userId: string): boolean {
    return (
      this.canDelete &&
      this.session.user?.id === userId &&
      !this.isDestroying &&
      !this.isDestroyed
    );
  }

  private async validateCurrentTask(): Promise<string> {
    const original = this.args.item.task;

    const [tasks, projects] = await Promise.all([
      this.api.findAll('tasks'),
      this.api.findAll('projects'),
    ]);

    const current = tasks.find((task) => task.id === original.id);

    if (!current) {
      return 'tasks.edit.not-found';
    }

    if (
      current.updatedAt !== original.updatedAt ||
      current.projectId !== original.projectId
    ) {
      return 'tasks.delete.conflict';
    }

    const project = projects.find((item) => item.id === current.projectId);

    if (!isTaskProjectWritable(project)) {
      return 'tasks.delete.unavailable-project';
    }

    return '';
  }

  @action
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async confirm(): Promise<void> {
    const userId = this.session.user?.id;

    if (!userId || this.isConfirmDisabled) {
      return;
    }

    const taskId = this.args.item.task.id;

    this.isSaving = true;
    this.errorKey = '';

    let cascadeStarted = false;
    let deleted = false;

    try {
      const validationError = await this.validateCurrentTask();

      if (!this.canContinue(userId)) {
        return;
      }

      if (validationError) {
        this.deletionPlan = null;
        this.errorKey = validationError;
        return;
      }

      const plan = await getTaskDeletionPlan(this.api, taskId);

      if (!this.canContinue(userId)) {
        return;
      }

      // First confirmation: preview only.
      if (!this.deletionPlan) {
        this.deletionPlan = plan;
        return;
      }

      // Require confirmation again if records changed.
      if (!isSameTaskDeletionPlan(this.deletionPlan, plan)) {
        this.deletionPlan = plan;
        this.errorKey = 'projects.cascade.plan-changed';
        return;
      }

      cascadeStarted = true;

      // Delete dependencies sequentially.
      for (const resource of TASK_CASCADE_RESOURCES) {
        for (const id of plan[resource]) {
          if (!this.canContinue(userId)) {
            throw new Error('Deletion interrupted');
          }

          await this.api.deleteRecord(resource, id);
        }
      }

      // Verify that no known dependencies remain.
      const remaining = await getTaskDeletionPlan(this.api, taskId);

      if (countTaskDependencies(remaining) > 0) {
        throw new Error('Dependent records remain');
      }

      const finalValidation = await this.validateCurrentTask();

      if (finalValidation || !this.canContinue(userId)) {
        throw new Error('Deletion no longer allowed');
      }

      // Delete the task only after dependencies.
      await this.api.deleteRecord('tasks', taskId);

      deleted = true;
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.deletionPlan = null;

        this.requiresReload = cascadeStarted;

        this.errorKey = cascadeStarted
          ? 'projects.cascade.interrupted'
          : 'tasks.delete.request-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (deleted && !this.isDestroying && !this.isDestroyed) {
      this.args.onDeleted(taskId);
    }
  }

  <template>
    <section
      class="mb-5 rounded-card border border-danger bg-surface p-5 shadow-card sm:p-6"
      data-test-task-delete-form
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="trash-2" @size="lg" />

          <h2 class="text-lg font-semibold">
            {{t "tasks.delete.title"}}
          </h2>
        </div>

        <Button
          @variant="ghost"
          @size="sm"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
          aria-label={{t "common.cancel"}}
          data-test-task-delete-cancel
        >
          <Icon @name="x" @size="sm" />
        </Button>
      </div>

      <p class="mt-4 break-words font-semibold text-content">
        {{@item.task.title}}
      </p>

      <p class="mt-2 text-sm text-muted">
        {{t "tasks.delete.description"}}
      </p>

      {{#if this.errorKey}}
        <div
          class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-task-delete-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}

      {{#if this.deletionPlan}}
        <div
          class="mt-5 rounded-card border border-border bg-surface-hover p-4"
          data-test-task-delete-preview
        >
          <p class="mb-3 text-sm font-semibold text-content">
            {{t "projects.cascade.summary"}}
          </p>

          <dl class="divide-y divide-border">
            {{#each this.deletionRows as |row|}}
              <div
                class="flex items-center justify-between gap-3 py-3"
                data-test-task-delete-row={{row.labelKey}}
              >
                <dt class="text-sm text-muted">
                  {{t row.labelKey}}
                </dt>

                <dd class="font-semibold text-content">
                  {{row.count}}
                </dd>
              </div>
            {{/each}}
          </dl>

          <div class="flex justify-between border-t border-border pt-4">
            <span class="font-semibold text-content">
              {{t "projects.cascade.total"}}
            </span>

            <span class="font-bold text-danger" data-test-task-delete-total>
              {{this.totalDeletionCount}}
            </span>
          </div>

          <p class="mt-4 text-sm text-danger">
            {{t "projects.cascade.warning"}}
          </p>
        </div>
      {{/if}}

      <div
        class="mt-5 flex flex-wrap justify-end gap-3 border-t border-border pt-5"
      >
        <Button
          @variant="outline"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
        >
          {{t "common.cancel"}}
        </Button>

        <Button
          @variant="danger"
          @loading={{this.isSaving}}
          @disabled={{this.isConfirmDisabled}}
          @onClick={{this.confirm}}
          data-test-task-delete-confirm
        >
          <Icon @name="trash-2" @size="sm" />
          {{t this.confirmLabelKey}}
        </Button>
      </div>
    </section>
  </template>
}
