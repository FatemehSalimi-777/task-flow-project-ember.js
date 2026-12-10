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

    try {
      const current = await this.api.findRecord('projects', project.id);

      // const isArchived = current.status === 'archived';

      if (!isProjectLifecycleStatusAllowed(current.status, operation)) {
        this.errorKey = 'projects.lifecycle.invalid-status';
        return;
      }

      if (operation === 'delete') {
        const [tasks, activityLogs, notifications] = await Promise.all([
          this.api.findAll('tasks'),
          this.api.findAll('activityLogs'),
          this.api.findAll('notifications'),
        ]);

        const hasTasks = tasks.some((task) => task.projectId === project.id);

        const hasActivity = activityLogs.some(
          (activity) =>
            activity.projectId === project.id ||
            (activity.entityType === 'project' &&
              activity.entityId === project.id),
        );

        const hasNotifications = notifications.some(
          (notification) =>
            notification.entityType === 'project' &&
            notification.entityId === project.id,
        );

        if (hasTasks || hasActivity || hasNotifications) {
          this.errorKey = 'projects.lifecycle.has-dependencies';
          return;
        }
        if (!this.canConfirm) {
          return;
        }
        await this.api.deleteRecord('projects', project.id);

        result = {
          action: 'delete',
          id: project.id,
        };
      } else {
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
        this.errorKey = 'projects.lifecycle.request-error';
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
            {{t "common.confirm"}}
          </Button>
        {{/if}}
      </div>
    </section>
  </template>
}
