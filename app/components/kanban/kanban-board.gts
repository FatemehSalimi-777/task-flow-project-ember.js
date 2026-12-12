import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';

import type IntlService from 'ember-intl/services/intl';
import type SessionService from 'taskflow/services/session';
import type ApiService from 'taskflow/services/api';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import KanbanColumnComponent from 'taskflow/components/kanban/kanban-column';

import { TASK_PRIORITIES, type TaskListItem } from 'taskflow/types/tasks';

import type {
  KanbanColumn,
  KanbanModel,
  KanbanDragState,
  KanbanDropTarget,
} from 'taskflow/types/kanban';

import type { Task, TaskStatus, UpdatePayload } from 'taskflow/types/entities';

import { buildKanbanColumns } from 'taskflow/utils/kanban-columns';

import { planKanbanMove } from 'taskflow/utils/kanban-position';

import { canPerformTaskActionInProject } from 'taskflow/utils/task-permissions';

interface KanbanBoardSignature {
  Args: {
    model: KanbanModel;
  };
}

export default class KanbanBoard extends Component<KanbanBoardSignature> {
  @service declare intl: IntlService;
  @service declare session: SessionService;
  @service declare api: ApiService;

  @tracked search = '';
  @tracked projectId = '';
  @tracked priority = '';
  @tracked assignee = '';

  @tracked dragState: KanbanDragState | null = null;

  @tracked savedMoveState: {
    model: KanbanModel;
    items: Map<string, TaskListItem>;
  } | null = null;

  @tracked pendingMoveState: {
    model: KanbanModel;
    item: TaskListItem;
  } | null = null;

  @tracked isMoving = false;
  @tracked moveErrorKey = '';
  @tracked moveSuccess = false;

  get allTasks(): TaskListItem[] {
    const savedState = this.savedMoveState;
    const pendingState = this.pendingMoveState;

    const savedItems =
      savedState?.model === this.args.model ? savedState.items : null;

    const pendingItem =
      pendingState?.model === this.args.model ? pendingState.item : null;

    return this.args.model.tasks.map((item) => {
      const savedItem = savedItems?.get(item.task.id) ?? item;

      if (pendingItem?.task.id === item.task.id) {
        return pendingItem;
      }

      return savedItem;
    });
  }

  get activeDrag(): KanbanDragState | null {
    const state = this.dragState;

    return state?.model === this.args.model ? state : null;
  }

  get draggedItem(): TaskListItem | null {
    const state = this.activeDrag;

    if (!state) {
      return null;
    }

    return this.allTasks.find((item) => item.task.id === state.taskId) ?? null;
  }

  get hasDraggableTasks(): boolean {
    return this.filteredTasks.some((item) => this.canDragItem(item));
  }

  get projectOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-projects'),
      },

      ...this.args.model.projects.map((project) => ({
        value: project.id,
        label: project.name,
      })),
    ];
  }

  get priorityOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-priorities'),
      },

      ...TASK_PRIORITIES.map((priority) => ({
        value: priority,
        label: this.intl.t(`projects.priority.${priority}`),
      })),
    ];
  }

  get assigneeOptions(): SelectOption[] {
    return [
      {
        value: '',
        label: this.intl.t('tasks.all-assignees'),
      },
      {
        value: 'me',
        label: this.intl.t('tasks.my-tasks'),
      },
      {
        value: 'unassigned',
        label: this.intl.t('tasks.unassigned'),
      },

      ...this.args.model.users.map((user) => ({
        value: `user:${user.id}`,
        label: user.name,
      })),
    ];
  }

  get hasFilters(): boolean {
    return Boolean(
      this.search || this.projectId || this.priority || this.assignee,
    );
  }

  get filteredTasks(): TaskListItem[] {
    const query = this.search.trim().toLowerCase();
    const currentUserId = this.session.user?.id;

    return this.allTasks.filter((item) => {
      const { task } = item;

      const searchableFields = [
        task.title,
        task.description,
        item.projectName ?? '',
        item.assigneeName ?? '',
        ...task.tags,
      ];

      const matchesSearch =
        !query ||
        searchableFields.some((value) => value.toLowerCase().includes(query));

      const matchesProject =
        !this.projectId || task.projectId === this.projectId;

      const matchesPriority = !this.priority || task.priority === this.priority;

      const matchesAssignee =
        !this.assignee ||
        (this.assignee === 'me'
          ? task.assigneeId === currentUserId
          : this.assignee === 'unassigned'
            ? task.assigneeId === null
            : this.assignee === `user:${task.assigneeId}`);

      return (
        matchesSearch && matchesProject && matchesPriority && matchesAssignee
      );
    });
  }

  get columns(): KanbanColumn[] {
    return buildKanbanColumns(this.filteredTasks);
  }

  @action
  canDragItem(item: TaskListItem): boolean {
    if (this.isMoving) {
      return false;
    }

    const project = this.args.model.projects.find(
      (project) => project.id === item.task.projectId,
    );

    return canPerformTaskActionInProject(
      this.session.user?.role,
      'workflow',
      project,
    );
  }

  @action
  isDraggingItem(item: TaskListItem): boolean {
    return this.activeDrag?.taskId === item.task.id;
  }

  @action
  isDropTarget(status: TaskStatus): boolean {
    return this.activeDrag?.target?.status === status;
  }

  @action
  isCardDropTarget(taskId: string, placement: 'before' | 'after'): boolean {
    const target = this.activeDrag?.target;

    return target?.anchorId === taskId && target.placement === placement;
  }

  private getDropItem(target: KanbanDropTarget): TaskListItem | null {
    const item = this.draggedItem;

    if (!item || !this.canDragItem(item)) {
      return null;
    }

    const plan = planKanbanMove(
      this.allTasks.map((entry) => entry.task),
      item.task.id,
      target,
    );

    if (plan.kind === 'invalid' || plan.kind === 'noop') {
      return null;
    }

    return item;
  }

  private canContinueMove(model: KanbanModel, userId: string): boolean {
    return (
      !this.isDestroying &&
      !this.isDestroyed &&
      this.args.model === model &&
      this.session.user?.id === userId
    );
  }

  private applyOptimisticMove(
    item: TaskListItem,
    status: TaskStatus,
    position: number,
    model: KanbanModel,
  ): void {
    const optimisticItem: TaskListItem = {
      ...item,

      task: {
        ...item.task,
        status,
        position,
      },

      statusKey: `dashboard.status.${status}`,
    };

    this.pendingMoveState = {
      model,
      item: optimisticItem,
    };
  }

  private applySavedMove(
    item: TaskListItem,
    savedTask: Task,
    model: KanbanModel,
  ): void {
    const updatedItem: TaskListItem = {
      ...item,

      task: savedTask,

      statusKey: `dashboard.status.${savedTask.status}`,
      priorityKey: `projects.priority.${savedTask.priority}`,
    };

    const previousItems =
      this.savedMoveState?.model === model
        ? this.savedMoveState.items
        : undefined;

    const items = new Map<string, TaskListItem>(previousItems);

    items.set(savedTask.id, updatedItem);

    this.savedMoveState = {
      model,
      items,
    };
  }

  private async persistMove(
    item: TaskListItem,
    target: KanbanDropTarget,
  ): Promise<void> {
    const userId = this.session.user?.id;

    if (!userId || !this.canDragItem(item)) {
      return;
    }

    const model = this.args.model;
    const original = item.task;
    const status = target.status;

    this.isMoving = true;
    this.moveErrorKey = '';
    this.moveSuccess = false;

    try {
      // Calculate the provisional position.
      const optimisticPlan = planKanbanMove(
        this.allTasks.map((entry) => entry.task),
        original.id,
        target,
      );

      if (optimisticPlan.kind === 'position-exhausted') {
        this.moveErrorKey = 'kanban.position-exhausted';
        return;
      }

      if (optimisticPlan.kind !== 'move') {
        return;
      }

      // Update the UI immediately.
      this.applyOptimisticMove(item, status, optimisticPlan.position, model);

      // Load authoritative API data.
      const [tasks, projects] = await Promise.all([
        this.api.findAll('tasks'),
        this.api.findAll('projects'),
      ]);

      if (!this.canContinueMove(model, userId)) {
        return;
      }

      const current = tasks.find((task) => task.id === original.id);

      if (!current) {
        this.moveErrorKey = 'tasks.edit.not-found';
        return;
      }

      // Reject stale task data.
      if (
        current.updatedAt !== original.updatedAt ||
        current.projectId !== original.projectId ||
        current.status !== original.status ||
        current.position !== original.position
      ) {
        this.moveErrorKey = 'kanban.move-conflict';
        return;
      }

      const project = projects.find(
        (project) => project.id === current.projectId,
      );

      if (
        !canPerformTaskActionInProject(
          this.session.user?.role,
          'workflow',
          project,
        )
      ) {
        this.moveErrorKey = 'kanban.move-forbidden';
        return;
      }

      // Recalculate the position using the latest API records.
      const confirmedPlan = planKanbanMove(tasks, current.id, target);

      if (confirmedPlan.kind === 'position-exhausted') {
        this.moveErrorKey = 'kanban.position-exhausted';
        return;
      }

      if (confirmedPlan.kind !== 'move') {
        this.moveErrorKey = 'kanban.move-conflict';
        return;
      }

      // Correct the optimistic position if necessary.
      if (confirmedPlan.position !== optimisticPlan.position) {
        this.applyOptimisticMove(item, status, confirmedPlan.position, model);
      }

      const payload: UpdatePayload<'tasks'> = {
        status,
        position: confirmedPlan.position,
        updatedAt: new Date().toISOString(),
      };

      // Persist status and position.
      const savedTask = await this.api.updateRecord(
        'tasks',
        current.id,
        payload,
      );

      if (!this.canContinueMove(model, userId)) {
        return;
      }

      // Commit the actual API response.
      this.applySavedMove(item, savedTask, model);

      this.moveSuccess = true;
    } catch {
      if (this.canContinueMove(model, userId)) {
        this.moveErrorKey = 'kanban.move-error';
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed) {
        this.pendingMoveState = null;
        this.isMoving = false;
      }
    }
  }
  @action
  startDrag(item: TaskListItem, event: DragEvent): void {
    const currentItem = this.allTasks.find(
      (entry) => entry.task.id === item.task.id,
    );

    const transfer = event.dataTransfer;

    if (!transfer || !currentItem || !this.canDragItem(currentItem)) {
      event.preventDefault();
      this.dragState = null;
      return;
    }

    this.moveErrorKey = '';
    this.moveSuccess = false;

    transfer.effectAllowed = 'move';

    transfer.setData('text/plain', currentItem.task.id);

    this.dragState = {
      model: this.args.model,
      taskId: currentItem.task.id,
      target: null,
    };
  }

  private getCardDropTarget(
    status: TaskStatus,
    taskId: string,
    event: DragEvent,
  ): KanbanDropTarget | null {
    const element = event.currentTarget;

    if (!(element instanceof Element)) {
      return null;
    }

    const bounds = element.getBoundingClientRect();

    const midpoint = bounds.top + bounds.height / 2;

    return {
      status,
      anchorId: taskId,
      placement: event.clientY < midpoint ? 'before' : 'after',
    };
  }

  private dragOverTarget(target: KanbanDropTarget, event: DragEvent): void {
    const state = this.activeDrag;

    if (!state) {
      return;
    }

    if (!this.getDropItem(target) || !event.dataTransfer) {
      if (state.target) {
        this.dragState = {
          ...state,
          target: null,
        };
      }

      return;
    }

    event.preventDefault();

    event.dataTransfer.dropEffect = 'move';

    const previous = state.target;

    if (
      !previous ||
      previous.status !== target.status ||
      previous.anchorId !== target.anchorId ||
      previous.placement !== target.placement
    ) {
      this.dragState = {
        ...state,
        target,
      };
    }
  }

  private async dropOnTarget(
    target: KanbanDropTarget,
    event: DragEvent,
  ): Promise<void> {
    if (!this.activeDrag) {
      return;
    }

    event.preventDefault();

    const item = this.getDropItem(target);

    const transferredId = event.dataTransfer?.getData('text/plain');

    this.dragState = null;

    if (!item || transferredId !== item.task.id) {
      return;
    }

    await this.persistMove(item, target);
  }

  @action
  dragOverColumn(status: TaskStatus, event: DragEvent): void {
    this.dragOverTarget(
      {
        status,
        anchorId: null,
        placement: 'end',
      },
      event,
    );
  }

  @action
  dragOverCard(status: TaskStatus, taskId: string, event: DragEvent): void {
    event.stopPropagation();

    const target = this.getCardDropTarget(status, taskId, event);

    if (target) {
      this.dragOverTarget(target, event);
    }
  }

  @action
  dragLeaveColumn(status: TaskStatus, event: DragEvent): void {
    const state = this.activeDrag;

    if (!state || state.target?.status !== status) {
      return;
    }

    const element = event.currentTarget;
    const relatedTarget = event.relatedTarget;

    if (
      element instanceof Element &&
      relatedTarget instanceof Node &&
      element.contains(relatedTarget)
    ) {
      return;
    }

    this.dragState = {
      ...state,
      target: null,
    };
  }

  @action
  async dropOnColumn(status: TaskStatus, event: DragEvent): Promise<void> {
    await this.dropOnTarget(
      {
        status,
        anchorId: null,
        placement: 'end',
      },
      event,
    );
  }

  @action
  async dropOnCard(
    status: TaskStatus,
    taskId: string,
    event: DragEvent,
  ): Promise<void> {
    event.stopPropagation();

    const target = this.getCardDropTarget(status, taskId, event);

    if (!target) {
      this.dragState = null;
      return;
    }

    await this.dropOnTarget(target, event);
  }

  @action
  endDrag(): void {
    this.dragState = null;
  }

  @action
  updateSearch(value: string): void {
    this.search = value;
  }

  @action
  updateProject(value: string): void {
    this.projectId = value;
  }

  @action
  updatePriority(value: string): void {
    this.priority = value;
  }

  @action
  updateAssignee(value: string): void {
    this.assignee = value;
  }

  @action
  resetFilters(): void {
    this.search = '';
    this.projectId = '';
    this.priority = '';
    this.assignee = '';
  }

  <template>
    <div class="mt-6">
      <section
        class="rounded-card border border-border bg-surface p-4"
        data-test-kanban-filters
      >
        <Input
          @id="kanban-search"
          @type="search"
          @label={{t "common.search"}}
          @placeholder={{t "tasks.search-placeholder"}}
          @value={{this.search}}
          @onChange={{this.updateSearch}}
          data-test-kanban-search
        />

        <div class="mt-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Select
            @id="kanban-project-filter"
            @label={{t "tasks.project-filter"}}
            @value={{this.projectId}}
            @options={{this.projectOptions}}
            @onChange={{this.updateProject}}
            data-test-kanban-project-filter
          />

          <Select
            @id="kanban-priority-filter"
            @label={{t "projects.priority"}}
            @value={{this.priority}}
            @options={{this.priorityOptions}}
            @onChange={{this.updatePriority}}
            data-test-kanban-priority-filter
          />

          <Select
            @id="kanban-assignee-filter"
            @label={{t "tasks.assignee-filter"}}
            @value={{this.assignee}}
            @options={{this.assigneeOptions}}
            @onChange={{this.updateAssignee}}
            data-test-kanban-assignee-filter
          />
        </div>
      </section>

      <div class="my-5 flex items-center justify-between gap-3">
        <p class="text-sm text-muted" data-test-kanban-task-count>
          {{t "tasks.result-count" count=this.filteredTasks.length}}
        </p>

        {{#if this.hasFilters}}
          <Button
            @variant="ghost"
            @size="sm"
            @onClick={{this.resetFilters}}
            data-test-reset-kanban-filters
          >
            <Icon @name="x" @size="sm" />
            {{t "common.reset"}}
          </Button>
        {{/if}}
      </div>

      {{#if this.isMoving}}
        <div
          class="mb-4 flex items-center gap-3 rounded-input border border-border bg-surface-hover p-3 text-sm text-content"
          role="status"
          data-test-kanban-move-loading
        >
          <span
            class="size-4 rounded-full border-2 border-brand border-e-transparent motion-safe:animate-spin"
            aria-hidden="true"
          ></span>

          {{t "kanban.move-saving"}}
        </div>
      {{else if this.moveErrorKey}}
        <div
          class="mb-4 rounded-input border border-danger bg-danger-soft p-3 text-sm text-danger"
          role="alert"
          data-test-kanban-move-error
        >
          {{t this.moveErrorKey}}
        </div>
      {{else if this.moveSuccess}}
        <p
          class="mb-4 text-sm font-medium text-content"
          role="status"
          data-test-kanban-move-success
        >
          {{t "kanban.move-success"}}
        </p>
      {{else if this.hasDraggableTasks}}
        <p class="mb-4 text-sm text-muted">
          {{t "kanban.drag-hint"}}
        </p>
      {{/if}}

      <div
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-busy={{this.isMoving}}
        data-test-kanban-board
      >
        {{#each this.columns key="status" as |column|}}
          <KanbanColumnComponent
            @column={{column}}
            @isDropTarget={{this.isDropTarget column.status}}
            @canDragItem={{this.canDragItem}}
            @isDraggingItem={{this.isDraggingItem}}
            @isCardDropTarget={{this.isCardDropTarget}}
            @onDragStart={{this.startDrag}}
            @onDragEnd={{this.endDrag}}
            @onDragOver={{this.dragOverColumn}}
            @onDragLeave={{this.dragLeaveColumn}}
            @onDrop={{this.dropOnColumn}}
            @onDragOverCard={{this.dragOverCard}}
            @onDropOnCard={{this.dropOnCard}}
          />
        {{/each}}
      </div>
    </div>
  </template>
}
