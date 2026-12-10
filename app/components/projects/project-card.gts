import type { TOC } from '@ember/component/template-only';
import { t, formatDate } from 'ember-intl';
import { LinkTo } from '@ember/routing';
import Button from 'taskflow/components/ui/button';

import Icon from 'taskflow/components/ui/icon';

import type { Project } from 'taskflow/types/entities';
import type { ProjectListItem } from 'taskflow/types/projects';
import type { ProjectLifecycleAction } from 'taskflow/types/projects';

interface ProjectCardSignature {
  Args: {
    item: ProjectListItem;
    canEdit: boolean;
    editDisabled: boolean;
    canDelete: boolean;

    onEdit: (project: Project) => void;
    onLifecycle: (project: Project, action: ProjectLifecycleAction) => void;
  };
}

function isArchived(project: Project): boolean {
  return project.status === 'archived';
}

const ProjectCard: TOC<ProjectCardSignature> = <template>
  <article
    class="flex flex-col rounded-card border border-border bg-surface p-5 shadow-card"
    data-test-project-card={{@item.project.id}}
  >
    <div class="flex items-center justify-between gap-3">
      <div class="flex-center size-11 rounded-card bg-surface-hover text-brand">
        <Icon @name="folder" @size="lg" />
      </div>

      <span
        class="rounded-full bg-surface-hover px-3 py-1 text-xs font-medium text-content"
        data-test-project-status
      >
        {{t @item.statusKey}}
      </span>
    </div>

    <h2
      class="mt-4 break-words text-lg font-semibold text-content"
      data-test-project-name
    >
      {{@item.project.name}}
    </h2>

    <p class="mt-2 line-clamp-3 text-sm text-muted">
      {{#if @item.project.description}}
        {{@item.project.description}}
      {{else}}
        {{t "projects.no-description"}}
      {{/if}}
    </p>

    <div class="mt-5 flex items-center justify-between">
      <span class="text-sm text-muted">
        {{t "projects.priority"}}
      </span>

      <span class="text-sm font-medium text-content" data-test-project-priority>
        {{t @item.priorityKey}}
      </span>
    </div>

    <div class="mt-5">
      <div class="mb-2 flex items-center justify-between">
        <span class="text-sm text-muted">
          {{t "projects.progress"}}
        </span>

        <span class="text-sm font-semibold text-brand">
          {{@item.progress}}%
        </span>
      </div>

      <progress
        class="h-2 w-full accent-brand"
        value={{@item.progress}}
        max="100"
        aria-label={{t "projects.progress"}}
        data-test-project-progress-bar
      ></progress>

      <p class="mt-2 text-xs text-muted">
        {{t
          "dashboard.task-progress"
          completed=@item.completedTasks
          total=@item.totalTasks
        }}
      </p>
    </div>

    <div class="mt-5 flex-1"></div>

    <div
      class="flex flex-col gap-3 border-t border-border pt-4 text-sm text-muted"
    >
      <div class="flex items-center gap-2">
        <Icon @name="user" @size="sm" />

        <span>
          {{#if @item.ownerName}}
            {{@item.ownerName}}
          {{else}}
            {{t "projects.unknown-owner"}}
          {{/if}}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <Icon @name="list-checks" @size="sm" />

        <span>
          {{t "projects.task-count" count=@item.totalTasks}}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <Icon @name="calendar" @size="sm" />

        {{#if @item.dueDate}}
          <time datetime={{@item.project.dueDate}}>
            {{formatDate @item.dueDate}}
          </time>
        {{else}}
          <span>
            {{t "projects.no-deadline"}}
          </span>
        {{/if}}
      </div>
    </div>
    <LinkTo
      @route="project-details"
      @model={{@item.project.id}}
      class="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
      data-test-view-project={{@item.project.id}}
    >
      <Icon @name="folder" @size="sm" />
      {{t "projects.details.view"}}
    </LinkTo>
    {{#if @canEdit}}
      <div
        class="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4"
      >
        <Button
          @variant="outline"
          @size="sm"
          @disabled={{@editDisabled}}
          @onClick={{fn @onEdit @item.project}}
          data-test-edit-project={{@item.project.id}}
        >
          <Icon @name="pencil" @size="sm" />
          {{t "common.edit"}}
        </Button>

        {{#if (isArchived @item.project)}}
          <Button
            @variant="outline"
            @size="sm"
            @disabled={{@editDisabled}}
            @onClick={{fn @onLifecycle @item.project "restore"}}
            data-test-restore-project={{@item.project.id}}
          >
            {{t "projects.lifecycle.restore"}}
          </Button>

          {{#if @canDelete}}
            <Button
              @variant="danger"
              @size="sm"
              @disabled={{@editDisabled}}
              @onClick={{fn @onLifecycle @item.project "delete"}}
              data-test-delete-project={{@item.project.id}}
            >
              {{t "common.delete"}}
            </Button>
          {{/if}}
        {{else}}
          <Button
            @variant="outline"
            @size="sm"
            @disabled={{@editDisabled}}
            @onClick={{fn @onLifecycle @item.project "archive"}}
            data-test-archive-project={{@item.project.id}}
          >
            {{t "projects.lifecycle.archive"}}
          </Button>
        {{/if}}
      </div>
    {{/if}}
  </article>
</template>;

export default ProjectCard;
