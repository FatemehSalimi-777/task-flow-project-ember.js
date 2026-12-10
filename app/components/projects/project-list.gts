import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';
import ProjectEdit from 'taskflow/components/projects/project-edit';

import type SessionService from 'taskflow/services/session';
import type { Project } from 'taskflow/types/entities';

import type IntlService from 'ember-intl/services/intl';

import Input from 'taskflow/components/ui/input';
import Select, { type SelectOption } from 'taskflow/components/ui/select';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import ProjectCard from 'taskflow/components/projects/project-card';
import ProjectCreate from 'taskflow/components/projects/project-create';
import ProjectLifecycle from 'taskflow/components/projects/project-lifecycle';
import {
  canPerformProjectAction,
  isProjectLifecycleStatusAllowed,
} from 'taskflow/utils/project-permissions';

import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  type ProjectListItem,
  type ProjectLifecycleAction,
  type ProjectLifecycleRequest,
  type ProjectLifecycleResult,
} from 'taskflow/types/projects';

interface ProjectListSignature {
  Args: {
    projects: ProjectListItem[];
  };
}

export default class ProjectList extends Component<ProjectListSignature> {
  @service declare intl: IntlService;

  @tracked search = '';
  @tracked status = '';
  @tracked priority = '';

  @service declare session: SessionService;

  @tracked editingProject: Project | null = null;
  @tracked editSuccess = false;

  @tracked editedProjects = new Map<ProjectListItem, Project>();

  @tracked lifecycleRequest: ProjectLifecycleRequest | null = null;

  @tracked lifecycleSuccessKey = '';

  @tracked deletedProjectItems = new Set<ProjectListItem>();

  get statusOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('projects.all-statuses'),
      },
      ...PROJECT_STATUSES.map((status) => ({
        value: status,
        label: this.intl.t(`projects.status.${status}`),
      })),
    ];
  }

  get priorityOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('projects.all-priorities'),
      },
      ...PROJECT_PRIORITIES.map((priority) => ({
        value: priority,
        label: this.intl.t(`projects.priority.${priority}`),
      })),
    ];
  }

  get filteredProjects(): ProjectListItem[] {
    const query = this.search.trim().toLowerCase();

    return this.projectsWithEdits.filter(({ project }) => {
      const matchesSearch =
        !query ||
        project.name.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query);

      const matchesStatus = !this.status || project.status === this.status;

      const matchesPriority =
        !this.priority || project.priority === this.priority;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }

  get hasFilters(): boolean {
    return Boolean(this.search || this.status || this.priority);
  }

  get isEditing(): boolean {
    return this.editingProject !== null;
  }

  get projectsWithEdits(): ProjectListItem[] {
    return this.args.projects
      .filter((item) => !this.deletedProjectItems.has(item))
      .map((item): ProjectListItem => {
        const project = this.editedProjects.get(item);

        if (!project) {
          return item;
        }

        return {
          ...item,
          project,
          dueDate: project.dueDate
            ? new Date(`${project.dueDate}T12:00:00`)
            : null,
          statusKey: `projects.status.${project.status}`,
          priorityKey: `projects.priority.${project.priority}`,
        };
      });
  }

  get canEdit(): boolean {
    return canPerformProjectAction(this.session.user?.role, 'edit');
  }

  get canDelete(): boolean {
    return canPerformProjectAction(this.session.user?.role, 'delete');
  }

  get hasOpenProjectAction(): boolean {
    return this.isEditing || this.lifecycleRequest !== null;
  }

  @action
  updateSearch(value: string): void {
    this.search = value;
  }

  @action
  updateStatus(value: string): void {
    this.status = value;
  }

  @action
  updatePriority(value: string): void {
    this.priority = value;
  }

  @action
  resetFilters(): void {
    this.search = '';
    this.status = '';
    this.priority = '';
  }

  @action
  startEdit(project: Project): void {
    if (!this.canEdit || this.hasOpenProjectAction) {
      return;
    }

    this.editSuccess = false;
    this.editingProject = project;
  }

  @action
  cancelEdit(): void {
    this.editingProject = null;
  }

  private applyProjectUpdate(project: Project): void {
    const editedProjects = new Map<ProjectListItem, Project>();

    for (const item of this.args.projects) {
      if (item.project.id === project.id) {
        editedProjects.set(item, project);
      } else {
        const previousEdit = this.editedProjects.get(item);

        if (previousEdit) {
          editedProjects.set(item, previousEdit);
        }
      }
    }

    this.editedProjects = editedProjects;
  }

  @action
  handleProjectUpdated(project: Project): void {
    this.applyProjectUpdate(project);

    this.editingProject = null;
    this.editSuccess = true;
  }

  @action
  startLifecycle(project: Project, operation: ProjectLifecycleAction): void {
    if (this.hasOpenProjectAction) {
      return;
    }

    if (!canPerformProjectAction(this.session.user?.role, operation)) {
      return;
    }

    if (!isProjectLifecycleStatusAllowed(project.status, operation)) {
      return;
    }

    this.lifecycleSuccessKey = '';

    this.lifecycleRequest = {
      project,
      action: operation,
    };
  }

  @action
  cancelLifecycle(): void {
    this.lifecycleRequest = null;
  }

  @action
  completeLifecycle(result: ProjectLifecycleResult): void {
    if (result.action === 'delete') {
      const deletedItems = new Set(this.deletedProjectItems);

      for (const item of this.args.projects) {
        if (item.project.id === result.id) {
          deletedItems.add(item);
        }
      }

      this.deletedProjectItems = deletedItems;
    } else {
      this.applyProjectUpdate(result.project);
    }

    this.lifecycleRequest = null;
    this.lifecycleSuccessKey = `projects.lifecycle.${result.action}-success`;
  }

  <template>
    <div class="mt-6">
      <ProjectCreate />
      {{#if this.editSuccess}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-project-edit-success
        >
          {{t "projects.edit.success"}}
        </p>
      {{/if}}

      {{#if this.editingProject}}
        <ProjectEdit
          @project={{this.editingProject}}
          @onSaved={{this.handleProjectUpdated}}
          @onCancel={{this.cancelEdit}}
        />
      {{/if}}
      {{#if this.lifecycleSuccessKey}}
        <p
          class="mb-5 text-sm font-medium text-content"
          role="status"
          data-test-project-lifecycle-success
        >
          {{t this.lifecycleSuccessKey}}
        </p>
      {{/if}}

      {{#if this.lifecycleRequest}}
        <ProjectLifecycle
          @request={{this.lifecycleRequest}}
          @onCompleted={{this.completeLifecycle}}
          @onCancel={{this.cancelLifecycle}}
        />
      {{/if}}
      <div class="rounded-card border border-border bg-surface p-4">
        <div class="grid items-end gap-4 md:grid-cols-3">
          <Input
            @id="project-search"
            @type="search"
            @label={{t "common.search"}}
            @placeholder={{t "projects.search-placeholder"}}
            @value={{this.search}}
            @onChange={{this.updateSearch}}
            data-test-project-search
          />

          <Select
            @id="project-status-filter"
            @label={{t "projects.status"}}
            @value={{this.status}}
            @options={{this.statusOptions}}
            @onChange={{this.updateStatus}}
            data-test-project-status-filter
          />

          <Select
            @id="project-priority-filter"
            @label={{t "projects.priority"}}
            @value={{this.priority}}
            @options={{this.priorityOptions}}
            @onChange={{this.updatePriority}}
            data-test-project-priority-filter
          />
        </div>
      </div>

      <div class="my-5 flex items-center justify-between gap-3">
        <p class="text-sm text-muted" data-test-project-count>
          {{t "projects.result-count" count=this.filteredProjects.length}}
        </p>

        {{#if this.hasFilters}}
          <Button
            @variant="ghost"
            @size="sm"
            @onClick={{this.resetFilters}}
            data-test-reset-project-filters
          >
            <Icon @name="x" @size="sm" />
            {{t "common.reset"}}
          </Button>
        {{/if}}
      </div>

      {{#if this.filteredProjects.length}}
        <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {{#each this.filteredProjects key="project.id" as |item|}}
            <ProjectCard
              @item={{item}}
              @canEdit={{this.canEdit}}
              @canDelete={{this.canDelete}}
              @editDisabled={{this.isEditing}}
              @onEdit={{this.startEdit}}
              @onLifecycle={{this.startLifecycle}}
            />
          {{/each}}
        </div>
      {{else}}
        <div
          class="flex-center min-h-64 flex-col gap-4 rounded-card border border-border bg-surface p-6 text-center"
          data-test-projects-empty
        >
          <div
            class="flex-center size-14 rounded-full bg-surface-hover text-muted"
          >
            <Icon @name="folder" @size="xl" />
          </div>

          <h2 class="font-semibold text-content">
            {{t "projects.empty-title"}}
          </h2>

          <p class="text-sm text-muted">
            {{#if this.hasFilters}}
              {{t "projects.no-filter-results"}}
            {{else}}
              {{t "projects.empty-description"}}
            {{/if}}
          </p>
        </div>
      {{/if}}
    </div>
  </template>
}
