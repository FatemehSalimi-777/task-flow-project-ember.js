import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';
import {
  canPerformProjectAction,
  isProjectLifecycleStatusAllowed,
} from 'taskflow/utils/project-permissions';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import type {
  ProjectLifecycleRequest,
  ProjectLifecycleResult,
} from 'taskflow/types/projects';

import {
  CASCADE_RESOURCES,
  getProjectDeletionPlan,
  countProjectDependencies,
  isSameDeletionPlan,
  type ProjectDeletionPlan,
} from 'taskflow/utils/project-cascade-delete';

interface ProjectLifecycleSignature {
  Args: {
    request: ProjectLifecycleRequest;
    onCompleted: (result: ProjectLifecycleResult) => void;
    onCancel: () => void;
  };
}

export default class ProjectLifecycle extends Component<ProjectLifecycleSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked isSaving = false;
  @tracked errorKey = '';
  @tracked deletionPlan: ProjectDeletionPlan | null = null;

  get canConfirm(): boolean {
    return canPerformProjectAction(
      this.session.user?.role,
      this.args.request.action,
    );
  }

  get titleKey(): string {
    return `projects.lifecycle.${this.args.request.action}`;
  }

  get descriptionKey(): string {
    return `${this.titleKey}-description`;
  }

  get confirmVariant(): 'danger' | 'primary' {
    return this.args.request.action === 'delete' ? 'danger' : 'primary';
  }

  get isDelete(): boolean {
    return this.args.request.action === 'delete';
  }

  get confirmLabelKey(): string {
    if (!this.isDelete) {
      return 'common.confirm';
    }

    return this.deletionPlan
      ? 'projects.cascade.delete-permanently'
      : 'projects.cascade.review';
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
        labelKey: 'projects.cascade.project',
        count: 1,
      },

      ...CASCADE_RESOURCES.map((resource) => ({
        labelKey: `projects.cascade.${resource}`,
        count: plan[resource].length,
      })),
    ];
  }

  get totalDeletionCount(): number {
    return this.deletionPlan
      ? 1 + countProjectDependencies(this.deletionPlan)
      : 0;
  }

  get canContinueDeletion(): boolean {
    return this.canConfirm && !this.isDestroying && !this.isDestroyed;
  }

  private async executeCascadeDelete(
    projectId: string,
    plan: ProjectDeletionPlan,
  ): Promise<void> {
    for (const resource of CASCADE_RESOURCES) {
      for (const id of plan[resource]) {
        if (!this.canContinueDeletion) {
          throw new Error('Deletion interrupted');
        }

        await this.api.deleteRecord(resource, id);
      }
    }

    const remaining = await getProjectDeletionPlan(this.api, projectId);

    if (countProjectDependencies(remaining) > 0) {
      throw new Error('Dependent records remain');
    }

    const current = await this.api.findRecord('projects', projectId);

    if (
      !this.canContinueDeletion ||
      !isProjectLifecycleStatusAllowed(current.status, 'delete')
    ) {
      throw new Error('Deletion no longer allowed');
    }

    await this.api.deleteRecord('projects', projectId);
  }

  @action
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async confirm(): Promise<void> {
    if (!this.canConfirm || this.isSaving) {
      return;
    }

    this.isSaving = true;
    this.errorKey = '';

    const { project, action: operation } = this.args.request;

    let result: ProjectLifecycleResult;
    let cascadeStarted = false;

    try {
      const current = await this.api.findRecord('projects', project.id);

      if (!isProjectLifecycleStatusAllowed(current.status, operation)) {
        this.deletionPlan = null;
        this.errorKey = 'projects.lifecycle.invalid-status';
        return;
      }

      if (operation === 'delete') {
        const plan = await getProjectDeletionPlan(this.api, project.id);

        if (!this.canContinueDeletion) {
          return;
        }

        // First confirmation: preview only.
        if (!this.deletionPlan) {
          this.deletionPlan = plan;
          return;
        }

        // Require confirmation again if dependencies changed.
        if (!isSameDeletionPlan(this.deletionPlan, plan)) {
          this.deletionPlan = plan;
          this.errorKey = 'projects.cascade.plan-changed';
          return;
        }

        // Second confirmation: permanent deletion.
        cascadeStarted = true;

        await this.executeCascadeDelete(project.id, plan);

        result = {
          action: 'delete',
          id: project.id,
        };
      } else {
        // Existing archive and restore logic.
        if (!this.canConfirm) {
          return;
        }

        const updatedProject = await this.api.updateRecord(
          'projects',
          project.id,
          {
            status: operation === 'archive' ? 'archived' : 'active',

            updatedAt: new Date().toISOString(),
          },
        );

        result = {
          action: operation,
          project: updatedProject,
        };
      }
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.deletionPlan = null;

        this.errorKey = cascadeStarted
          ? 'projects.cascade.interrupted'
          : 'projects.lifecycle.request-error';
      }

      return;
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (!this.isDestroying && !this.isDestroyed) {
      this.args.onCompleted(result);
    }
  }

  <template>
    <section
      class="mb-5 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
      data-test-project-lifecycle
    >
      <div class="flex items-start gap-3">
        <div
          class="flex-center size-10 shrink-0 rounded-full bg-surface-hover text-brand"
        >
          <Icon @name="info" @size="lg" />
        </div>

        <div class="min-w-0">
          <h2 class="text-lg font-semibold text-content">
            {{t this.titleKey}}
          </h2>

          <p class="mt-2 break-words text-sm text-muted">
            {{t this.descriptionKey project=@request.project.name}}
          </p>
        </div>
      </div>

      {{#if this.errorKey}}
        <div
          class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-project-lifecycle-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}
      {{#if this.deletionPlan}}
        <div
          class="mt-5 rounded-card border border-border bg-surface-hover p-4"
          data-test-cascade-preview
        >
          <p class="mb-3 text-sm font-semibold text-content">
            {{t "projects.cascade.summary"}}
          </p>

          <dl class="divide-y divide-border">
            {{#each this.deletionRows as |row|}}
              <div
                class="flex items-center justify-between gap-3 py-3"
                data-test-cascade-row={{row.labelKey}}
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

            <span class="font-bold text-danger" data-test-cascade-total>
              {{this.totalDeletionCount}}
            </span>
          </div>

          <p class="mt-4 text-sm text-danger">
            {{t "projects.cascade.warning"}}
          </p>
        </div>
      {{/if}}

      <div class="mt-5 flex flex-wrap justify-end gap-3">
        <Button
          @variant="outline"
          @disabled={{this.isSaving}}
          @onClick={{this.cancel}}
          data-test-project-lifecycle-cancel
        >
          {{t "common.cancel"}}
        </Button>

        {{#if this.canConfirm}}
          <Button
            @variant={{this.confirmVariant}}
            @loading={{this.isSaving}}
            @disabled={{this.isSaving}}
            @onClick={{this.confirm}}
            data-test-project-lifecycle-confirm
          >
            {{t this.confirmLabelKey}}
          </Button>
        {{/if}}
      </div>
    </section>
  </template>
}
