import type { TOC } from '@ember/component/template-only';
import { t } from 'ember-intl';

import ProjectList from 'taskflow/components/projects/project-list';
import Icon from 'taskflow/components/ui/icon';

import type { ProjectsModel } from 'taskflow/types/projects';

interface ProjectsSignature {
  Args: {
    model: ProjectsModel | null;
  };
}

const Projects: TOC<ProjectsSignature> = <template>
  <section class="mx-auto max-w-7xl">
    <div>
      <h1 class="text-page-title font-bold text-content" data-test-page-title>
        {{t "nav.projects"}}
      </h1>

      <p class="mt-1 text-muted">
        {{t "projects.description"}}
      </p>
    </div>

    {{#if @model}}
      <ProjectList @projects={{@model.projects}} />
    {{else}}
      <div
        class="mt-6 rounded-card border border-danger bg-danger-soft p-6"
        role="alert"
        data-test-projects-error
      >
        <div class="flex items-center gap-3 text-danger">
          <Icon @name="info" @size="lg" />

          <p class="font-semibold">
            {{t "projects.load-error"}}
          </p>
        </div>

        <p class="mt-3 text-sm text-content">
          {{t "dashboard.retry-message"}}
        </p>
      </div>
    {{/if}}
  </section>
</template>;

export default Projects;
