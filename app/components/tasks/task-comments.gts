import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { t, formatDate } from 'ember-intl';

import type ApiService from 'taskflow/services/api';
import type SessionService from 'taskflow/services/session';

import Button from 'taskflow/components/ui/button';
import Textarea from 'taskflow/components/ui/textarea';
import Icon from 'taskflow/components/ui/icon';

import type {
  Comment,
  Task,
  Project,
  CreatePayload,
  UpdatePayload,
} from 'taskflow/types/entities';

import type {
  TaskDetails,
  TaskDetailsComment,
} from 'taskflow/types/task-details';

import {
  canCreateComment,
  canEditComment,
  canDeleteComment,
} from 'taskflow/utils/comment-permissions';

import { isTaskProjectWritable } from 'taskflow/utils/task-permissions';

import {
  COMMENT_CASCADE_RESOURCES,
  getCommentDeletionPlan,
  countCommentDependencies,
  isSameCommentDeletionPlan,
  type CommentDeletionPlan,
} from 'taskflow/utils/comment-cascade-delete';

interface TaskCommentsSignature {
  Args: {
    details: TaskDetails;
    onSaved: (item: TaskDetailsComment) => void;
    onDeleted: (taskId: string, commentId: string) => void;
  };
}

interface CommentDraft {
  taskId: string;
  mode: 'write' | 'delete';
  body: string;
  original: Comment | null;
}

interface CommentContext {
  project: Project;
  comments: Comment[];
}

const MAX_COMMENT_LENGTH = 2000;

export default class TaskComments extends Component<TaskCommentsSignature> {
  @service declare api: ApiService;
  @service declare session: SessionService;

  @tracked draft: CommentDraft | null = null;
  @tracked deletionPlan: CommentDeletionPlan | null = null;

  @tracked isSaving = false;
  @tracked errorKey = '';
  @tracked successKey = '';
  @tracked blockedTaskId: string | null = null;

  get currentDraft(): CommentDraft | null {
    return this.draft?.taskId === this.args.details.task.id ? this.draft : null;
  }

  get body(): string {
    return this.currentDraft?.body ?? '';
  }

  get selectedComment(): Comment | null {
    return this.currentDraft?.original ?? null;
  }

  get isEditing(): boolean {
    return this.currentDraft?.mode === 'write' && this.selectedComment !== null;
  }

  get isDeleting(): boolean {
    return this.currentDraft?.mode === 'delete';
  }

  get requiresReload(): boolean {
    return this.blockedTaskId === this.args.details.task.id;
  }

  get canWrite(): boolean {
    return canCreateComment(this.session.user, this.args.details.project);
  }

  get actionsDisabled(): boolean {
    return (
      this.isSaving ||
      this.requiresReload ||
      this.isEditing ||
      this.isDeleting ||
      Boolean(this.body.trim())
    );
  }

  get isSaveDisabled(): boolean {
    return (
      !this.canWrite || this.isSaving || this.requiresReload || this.isDeleting
    );
  }

  get isConfirmDisabled(): boolean {
    const comment = this.selectedComment;

    return (
      this.isSaving ||
      this.requiresReload ||
      !comment ||
      !canDeleteComment(this.session.user, this.args.details.project, comment)
    );
  }

  get submitLabelKey(): string {
    return this.isEditing ? 'common.save' : 'tasks.comments.post';
  }

  get deleteLabelKey(): string {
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
        labelKey: 'tasks.comments.single',
        count: 1,
      },
      ...COMMENT_CASCADE_RESOURCES.map((resource) => ({
        labelKey: `projects.cascade.${resource}`,
        count: plan[resource].length,
      })),
    ];
  }

  get totalDeletionCount(): number {
    return this.deletionPlan
      ? 1 + countCommentDependencies(this.deletionPlan)
      : 0;
  }

  get isCancelDisabled(): boolean {
    return this.isSaving || this.requiresReload;
  }

  @action
  canEditItem(item: TaskDetailsComment): boolean {
    return canEditComment(
      this.session.user,
      this.args.details.project,
      item.comment,
    );
  }

  @action
  canDeleteItem(item: TaskDetailsComment): boolean {
    return canDeleteComment(
      this.session.user,
      this.args.details.project,
      item.comment,
    );
  }

  private canContinue(userId: string, taskId: string): boolean {
    return (
      !this.isDestroying &&
      !this.isDestroyed &&
      this.session.user?.id === userId &&
      this.args.details.task.id === taskId
    );
  }

  private async loadContext(
    originalTask: Task,
  ): Promise<CommentContext | null> {
    const [tasks, projects, comments] = await Promise.all([
      this.api.findAll('tasks', {
        id: originalTask.id,
      }),

      this.api.findAll('projects', {
        id: originalTask.projectId,
      }),

      this.api.findAll('comments', {
        taskId: originalTask.id,
      }),
    ]);

    const task = tasks.find(
      (item) =>
        item.id === originalTask.id &&
        item.projectId === originalTask.projectId,
    );

    const project = projects.find(
      (item) =>
        item.id === originalTask.projectId && isTaskProjectWritable(item),
    );

    if (!task || !project) {
      return null;
    }

    return {
      project,

      comments: comments.filter((item) => item.taskId === task.id),
    };
  }

  private resetEditor(): void {
    this.draft = null;
    this.deletionPlan = null;
    this.errorKey = '';
  }

  @action
  updateBody(value: string): void {
    if (this.isSaveDisabled) {
      return;
    }

    this.draft = {
      taskId: this.args.details.task.id,
      mode: 'write',
      original: this.selectedComment,
      body: value,
    };

    this.errorKey = '';
    this.successKey = '';
  }

  @action
  startEdit(item: TaskDetailsComment): void {
    if (!this.canEditItem(item) || this.actionsDisabled) {
      return;
    }

    this.resetEditor();
    this.successKey = '';

    this.draft = {
      taskId: this.args.details.task.id,
      mode: 'write',
      original: item.comment,
      body: item.comment.body,
    };
  }

  @action
  startDelete(item: TaskDetailsComment): void {
    if (!this.canDeleteItem(item) || this.actionsDisabled) {
      return;
    }

    this.resetEditor();
    this.successKey = '';

    this.draft = {
      taskId: this.args.details.task.id,
      mode: 'delete',
      original: item.comment,
      body: '',
    };
  }

  @action
  cancel(): void {
    if (!this.isSaving && !this.requiresReload) {
      this.resetEditor();
    }
  }

  @action
  async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();

    const user = this.session.user;

    if (!user || this.isSaveDisabled) {
      return;
    }

    this.errorKey = '';
    this.successKey = '';

    const body = this.body.trim();

    if (!body || body.length > MAX_COMMENT_LENGTH) {
      this.errorKey = 'tasks.comments.invalid-body';
      return;
    }

    const task = this.args.details.task;
    const original = this.selectedComment;

    this.isSaving = true;

    let savedItem: TaskDetailsComment | null = null;

    try {
      const context = await this.loadContext(task);

      if (!this.canContinue(user.id, task.id)) {
        return;
      }

      if (!context || !canCreateComment(this.session.user, context.project)) {
        this.errorKey = 'tasks.comments.unavailable';
        return;
      }

      const now = new Date().toISOString();

      let savedComment: Comment;

      if (original) {
        const current = context.comments.find(
          (item) => item.id === original.id,
        );

        if (
          !current ||
          current.updatedAt !== original.updatedAt ||
          current.body !== original.body
        ) {
          this.errorKey = 'tasks.comments.conflict';
          return;
        }

        if (!canEditComment(this.session.user, context.project, current)) {
          this.errorKey = 'tasks.comments.forbidden';
          return;
        }

        const payload: UpdatePayload<'comments'> = {
          body,
          updatedAt: now,
        };

        savedComment = await this.api.updateRecord(
          'comments',
          current.id,
          payload,
        );
      } else {
        const payload: CreatePayload<'comments'> = {
          taskId: task.id,
          authorId: user.id,
          body,
          createdAt: now,
          updatedAt: now,
        };

        savedComment = await this.api.createRecord('comments', payload);
      }

      savedItem = {
        comment: savedComment,
        authorName: user.name,
        createdAt: new Date(savedComment.createdAt),
        updatedAt: new Date(savedComment.updatedAt),
      };
    } catch {
      if (this.canContinue(user.id, task.id)) {
        this.errorKey = 'tasks.comments.save-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (savedItem && this.canContinue(user.id, task.id)) {
      this.resetEditor();

      this.successKey = original
        ? 'tasks.comments.updated'
        : 'tasks.comments.created';

      this.args.onSaved(savedItem);
    }
  }

  @action
  async confirmDelete(): Promise<void> {
    const user = this.session.user;
    const original = this.selectedComment;

    if (!user || !original || !this.isDeleting || this.isConfirmDisabled) {
      return;
    }

    const task = this.args.details.task;

    this.isSaving = true;
    this.errorKey = '';

    let cascadeStarted = false;
    let deleted = false;

    try {
      const context = await this.loadContext(task);

      if (!this.canContinue(user.id, task.id)) {
        return;
      }

      const current = context?.comments.find((item) => item.id === original.id);

      if (
        !current ||
        current.updatedAt !== original.updatedAt ||
        current.body !== original.body
      ) {
        this.deletionPlan = null;
        this.errorKey = 'tasks.comments.conflict';
        return;
      }

      if (
        !context ||
        !canDeleteComment(this.session.user, context.project, current)
      ) {
        this.deletionPlan = null;
        this.errorKey = 'tasks.comments.forbidden';
        return;
      }

      const plan = await getCommentDeletionPlan(this.api, current.id);

      if (!this.canContinue(user.id, task.id)) {
        return;
      }

      // First confirmation: preview only.
      if (!this.deletionPlan) {
        this.deletionPlan = plan;
        return;
      }

      if (!isSameCommentDeletionPlan(this.deletionPlan, plan)) {
        this.deletionPlan = plan;
        this.errorKey = 'projects.cascade.plan-changed';
        return;
      }

      if (!canDeleteComment(this.session.user, context.project, current)) {
        this.errorKey = 'tasks.comments.forbidden';
        return;
      }

      cascadeStarted = true;

      for (const resource of COMMENT_CASCADE_RESOURCES) {
        for (const id of plan[resource]) {
          if (
            !this.canContinue(user.id, task.id) ||
            !canDeleteComment(this.session.user, context.project, current)
          ) {
            throw new Error('Deletion interrupted');
          }

          await this.api.deleteRecord(resource, id);
        }
      }

      const remaining = await getCommentDeletionPlan(this.api, current.id);

      if (countCommentDependencies(remaining) > 0) {
        throw new Error('Dependent records remain');
      }

      const finalContext = await this.loadContext(task);

      const finalComment = finalContext?.comments.find(
        (item) => item.id === current.id,
      );

      if (
        !this.canContinue(user.id, task.id) ||
        !finalContext ||
        !finalComment ||
        finalComment.updatedAt !== current.updatedAt ||
        finalComment.body !== current.body ||
        !canDeleteComment(this.session.user, finalContext.project, finalComment)
      ) {
        throw new Error('Deletion no longer allowed');
      }

      await this.api.deleteRecord('comments', current.id);

      deleted = true;
    } catch {
      if (!this.isDestroying && !this.isDestroyed) {
        this.deletionPlan = null;

        if (cascadeStarted) {
          this.blockedTaskId = task.id;
        }

        this.errorKey = cascadeStarted
          ? 'projects.cascade.interrupted'
          : 'tasks.comments.delete-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.isSaving = false;
      }
    }

    if (deleted && this.canContinue(user.id, task.id)) {
      this.resetEditor();
      this.successKey = 'tasks.comments.deleted';

      this.args.onDeleted(task.id, original.id);
    }
  }

  <template>
    <section
      class="rounded-card border border-border bg-surface p-6 shadow-card"
      data-test-task-details-comments
    >
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-semibold text-content">
          {{t "tasks.details.comments"}}
        </h2>

        <span
          class="rounded-full bg-surface-hover px-3 py-1 text-xs text-muted"
          data-test-task-details-comment-count
        >
          {{@details.comments.length}}
        </span>
      </div>

      {{#if this.successKey}}
        <p
          class="mt-4 text-sm font-medium text-content"
          role="status"
          data-test-task-comment-success
        >
          {{t this.successKey}}
        </p>
      {{/if}}

      {{#if this.errorKey}}
        <div
          class="mt-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-task-comment-error
        >
          {{t this.errorKey}}
        </div>
      {{/if}}

      <div class="mt-4 divide-y divide-border">
        {{#each @details.comments key="comment.id" as |item|}}
          <article
            class="flex items-start gap-3 py-4"
            data-test-task-details-comment={{item.comment.id}}
          >
            <div
              class="flex-center size-9 shrink-0 rounded-full bg-surface-hover text-brand"
            >
              <Icon @name="user" @size="sm" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-sm font-semibold text-content">
                  {{#if item.authorName}}
                    {{item.authorName}}
                  {{else}}
                    {{t "dashboard.unknown-user"}}
                  {{/if}}
                </p>

                <time
                  class="text-xs text-muted"
                  datetime={{item.comment.createdAt}}
                >
                  {{formatDate item.createdAt}}
                </time>
              </div>

              <p
                class="mt-2 whitespace-pre-wrap break-words text-sm text-content"
                data-test-task-comment-body
              >
                {{item.comment.body}}
              </p>

              <div class="mt-3 flex flex-wrap gap-2">
                {{#if (this.canEditItem item)}}
                  <Button
                    @variant="ghost"
                    @size="sm"
                    @disabled={{this.actionsDisabled}}
                    @onClick={{fn this.startEdit item}}
                    data-test-edit-comment={{item.comment.id}}
                  >
                    <Icon @name="pencil" @size="sm" />
                    {{t "common.edit"}}
                  </Button>
                {{/if}}

                {{#if (this.canDeleteItem item)}}
                  <Button
                    @variant="danger"
                    @size="sm"
                    @disabled={{this.actionsDisabled}}
                    @onClick={{fn this.startDelete item}}
                    data-test-delete-comment={{item.comment.id}}
                  >
                    <Icon @name="trash-2" @size="sm" />
                    {{t "common.delete"}}
                  </Button>
                {{/if}}
              </div>
            </div>
          </article>
        {{else}}
          <p
            class="py-6 text-center text-sm text-muted"
            data-test-task-comments-empty
          >
            {{t "tasks.details.no-comments"}}
          </p>
        {{/each}}
      </div>

      {{#if this.isDeleting}}
        <section
          class="mt-4 rounded-card border border-danger bg-surface-hover p-4"
          data-test-task-comment-delete-form
        >
          <h3 class="font-semibold text-danger">
            {{t "tasks.comments.delete-title"}}
          </h3>

          {{#if this.selectedComment}}
            <p class="mt-3 break-words text-sm text-content">
              {{this.selectedComment.body}}
            </p>
          {{/if}}

          {{#if this.deletionPlan}}
            <div class="mt-4" data-test-comment-delete-preview>
              <p class="text-sm font-medium text-content">
                {{t "projects.cascade.summary"}}
              </p>

              <dl class="mt-3 divide-y divide-border">
                {{#each this.deletionRows as |row|}}
                  <div class="flex justify-between gap-3 py-2">
                    <dt class="text-sm text-muted">
                      {{t row.labelKey}}
                    </dt>

                    <dd class="font-medium text-content">
                      {{row.count}}
                    </dd>
                  </div>
                {{/each}}
              </dl>

              <div class="flex justify-between border-t border-border pt-3">
                <span class="font-medium text-content">
                  {{t "projects.cascade.total"}}
                </span>

                <span
                  class="font-bold text-danger"
                  data-test-comment-delete-total
                >
                  {{this.totalDeletionCount}}
                </span>
              </div>

              <p class="mt-3 text-sm text-danger">
                {{t "projects.cascade.warning"}}
              </p>
            </div>
          {{/if}}

          <div class="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              @variant="outline"
              @disabled={{this.isCancelDisabled}}
              @onClick={{this.cancel}}
              data-test-comment-delete-cancel
            >
              {{t "common.cancel"}}
            </Button>

            <Button
              @variant="danger"
              @loading={{this.isSaving}}
              @disabled={{this.isConfirmDisabled}}
              @onClick={{this.confirmDelete}}
              data-test-comment-delete-confirm
            >
              {{t this.deleteLabelKey}}
            </Button>
          </div>
        </section>
      {{else if this.canWrite}}
        <form
          class="mt-5 border-t border-border pt-5"
          novalidate
          data-test-task-comment-form
          {{on "submit" this.save}}
        >
          {{#if this.isEditing}}
            <h3 class="mb-3 font-semibold text-content">
              {{t "tasks.comments.edit-title"}}
            </h3>
          {{/if}}

          <Textarea
            @id="task-comment-body"
            @label={{t "tasks.comments.body"}}
            @placeholder={{t "tasks.comments.placeholder"}}
            @value={{this.body}}
            @onChange={{this.updateBody}}
            @rows={{3}}
            @maxLength={{2000}}
            @showCount={{true}}
            @required={{true}}
            @disabled={{this.isSaveDisabled}}
            data-test-comment-body
          />

          <div class="mt-4 flex flex-wrap justify-end gap-2">
            {{#if this.currentDraft}}
              <Button
                @variant="outline"
                @disabled={{this.isSaving}}
                @onClick={{this.cancel}}
                data-test-comment-cancel
              >
                {{t "common.cancel"}}
              </Button>
            {{/if}}

            <Button
              @type="submit"
              @loading={{this.isSaving}}
              @disabled={{this.isSaveDisabled}}
              data-test-comment-submit
            >
              {{t this.submitLabelKey}}
            </Button>
          </div>
        </form>
      {{else}}
        <p class="mt-4 text-sm text-muted">
          {{t "tasks.comments.read-only"}}
        </p>
      {{/if}}
    </section>
  </template>
}
