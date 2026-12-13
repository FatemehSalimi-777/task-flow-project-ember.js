import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import { ApiError, type default as ApiService } from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import type { TeamListItem } from 'taskflow/types/teams';

interface TeamDeleteSignature {
  Args: {
    item: TeamListItem;
    onDeleted: (id: string) => void;
    onCancel: () => void;
  };
}

function sameMemberIds(
  first: readonly string[],
  second: readonly string[],
): boolean {
  const firstIds = [...first].sort();
  const secondIds = [...second].sort();

  return (
    firstIds.length === secondIds.length &&
    firstIds.every((id, index) => id === secondIds[index])
  );
}

export default class TeamDelete extends Component<TeamDeleteSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked isSaving = false;
  @tracked errorKey = '';
  @tracked blockedProjectCount = 0;

  get canDelete(): boolean {
    return this.session.isAdmin;
  }

  get isConfirmDisabled(): boolean {
    return !this.canDelete || this.isSaving;
  }

  private canContinue(adminId: string, teamId: string): boolean {
    return (
      this.canDelete &&
      this.session.user?.id === adminId &&
      this.args.item.team.id === teamId &&
      !this.isDestroying &&
      !this.isDestroyed
    );
  }

  @action
  cancel(): void {
    if (!this.isSaving) {
      this.args.onCancel();
    }
  }

  @action
  async confirm(): Promise<void> {
    const adminId = this.session.user?.id;

    if (!adminId || !this.canDelete || this.isSaving) {
      return;
    }

    const original = this.args.item.team;
    const teamId = original.id;

    this.isSaving = true;
    this.errorKey = '';
    this.blockedProjectCount = 0;

    let deleted = false;
    let deleteRequested = false;

    try {
      const [teams, projects] = await Promise.all([
        this.api.findAll('teams'),
        this.api.findAll('projects'),
      ]);

      if (!this.canContinue(adminId, teamId)) {
        return;
      }

      const current = teams.find((team) => team.id === teamId);

      if (!current) {
        this.errorKey = 'teams.delete.not-found';
        return;
      }

      // Prevent deleting a team that changed externally.
      if (
        current.name !== original.name ||
        current.description !== original.description ||
        current.leaderId !== original.leaderId ||
        !sameMemberIds(current.memberIds, original.memberIds)
      ) {
        this.errorKey = 'teams.delete.conflict';
        return;
      }

      // Project.teamId is required, so never delete a team
      // while projects still reference it.
      const relatedProjects = projects.filter(
        (project) => project.teamId === teamId,
      );

      if (relatedProjects.length > 0) {
        this.blockedProjectCount = relatedProjects.length;
        this.errorKey = 'teams.delete.has-projects';
        return;
      }

      if (!this.canContinue(adminId, teamId)) {
        return;
      }

      deleteRequested = true;

      await this.api.deleteRecord('teams', teamId);

      deleted = true;
    } catch (error: unknown) {
      if (!this.isDestroying && !this.isDestroyed) {
        if (
          deleteRequested &&
          error instanceof ApiError &&
          error.status === 409
        ) {
          this.errorKey = 'teams.delete.server-conflict';
        } else {
          this.errorKey = 'teams.delete.save-error';
        }
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (deleted && !this.isDestroying && !this.isDestroyed) {
      this.args.onDeleted(teamId);
    }

    if (deleted && !this.isDestroying && !this.isDestroyed) {
      this.args.onDeleted(teamId);
    }
  }

  <template>
    {{#if this.canDelete}}
      <section
        class="mb-5 rounded-card border border-danger bg-surface p-5 shadow-card sm:p-6"
        data-test-team-delete-form
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="trash-2" @size="lg" />

          <h2 class="text-lg font-semibold">
            {{t "teams.delete.title"}}
          </h2>
        </div>

        <p class="mt-4 break-words font-medium text-content">
          {{@item.team.name}}
        </p>

        <p class="mt-2 text-sm text-muted">
          {{t "teams.delete.description"}}
        </p>

        {{#if this.errorKey}}
          <div
            class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
            role="alert"
            data-test-team-delete-error
          >
            {{t this.errorKey count=this.blockedProjectCount}}
          </div>
        {{/if}}

        <div
          class="mt-5 flex flex-wrap justify-end gap-3 border-t border-border pt-5"
        >
          <Button
            @variant="outline"
            @disabled={{this.isSaving}}
            @onClick={{this.cancel}}
            data-test-team-delete-cancel
          >
            {{t "common.cancel"}}
          </Button>

          <Button
            @variant="danger"
            @loading={{this.isSaving}}
            @disabled={{this.isConfirmDisabled}}
            @onClick={{this.confirm}}
            data-test-team-delete-confirm
          >
            <Icon @name="trash-2" @size="sm" />
            {{t "common.delete"}}
          </Button>
        </div>
      </section>
    {{/if}}
  </template>
}
