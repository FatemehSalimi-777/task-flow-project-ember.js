import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';

import Input from 'taskflow/components/ui/input';
import Select, { type SelectOption } from 'taskflow/components/ui/select';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import ProjectCard from 'taskflow/components/projects/project-card';
import ProjectCreate from 'taskflow/components/projects/project-create';

import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  type ProjectListItem,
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

    return this.args.projects.filter(({ project }) => {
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

  <template>
    <div class="mt-6">
      <ProjectCreate />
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
            <ProjectCard @item={{item}} />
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
