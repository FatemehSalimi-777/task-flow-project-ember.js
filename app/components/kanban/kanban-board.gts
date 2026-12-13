import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { t } from 'ember-intl';
import { on } from '@ember/modifier';

import type IntlService from 'ember-intl/services/intl';
import type SessionService from 'taskflow/services/session';
import type ApiService from 'taskflow/services/api';

import Input from 'taskflow/components/ui/input';
import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';

import Select, { type SelectOption } from 'taskflow/components/ui/select';

import KanbanColumnComponent from 'taskflow/components/kanban/kanban-column';

import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskListItem,
} from 'taskflow/types/tasks';

import type {
  KanbanColumn,
  KanbanModel,
  KanbanDragState,
  KanbanDropTarget,
} from 'taskflow/types/kanban';

import type { Task, TaskStatus, UpdatePayload } from 'taskflow/types/entities';

import { buildKanbanColumns } from 'taskflow/utils/kanban-columns';

import { planKanbanMove } from 'taskflow/utils/kanban-position';

import {
  canPerformTaskAction,
  canPerformTaskActionInProject,
} from 'taskflow/utils/task-permissions';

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
  @tracked moveTaskId = '';
  @tracked moveStatus = '';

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
    return buildKanbanColumns(this.filteredTasks).map((column) => ({
      ...column,
      tasks: column.tasks.map((item) => ({
        ...item,
        canDrag: this.canDragItem(item),
      })),
    }));
  }

  get showMoveControls(): boolean {
    return canPerformTaskAction(this.session.user?.role, 'workflow');
  }

  get movableTasks(): TaskListItem[] {
    return this.filteredTasks.filter((item) =>
      this.hasItemWorkflowPermission(item),
    );
  }

  get moveTaskOptions(): SelectOption[] {
    return this.movableTasks.map((item) => ({
      value: item.task.id,
      label: `${item.task.title} — ${
        item.projectName ?? this.intl.t('tasks.unknown-project')
      }`,
    }));
  }

  get moveStatusOptions(): SelectOption[] {
    return TASK_STATUSES.map((status) => ({
      value: status,
      label: this.intl.t(`dashboard.status.${status}`),
    }));
  }

  get selectedMoveItem(): TaskListItem | null {
    return (
      this.movableTasks.find((item) => item.task.id === this.moveTaskId) ?? null
    );
  }

  get selectedMoveTaskId(): string {
    return this.selectedMoveItem?.task.id ?? '';
  }

  get moveDestinationStatus(): string {
    const item = this.selectedMoveItem;

    return item ? this.moveStatus || item.task.status : '';
  }

  get isMoveTaskDisabled(): boolean {
    return this.isMoving || this.movableTasks.length === 0;
  }

  get isMoveStatusDisabled(): boolean {
    return this.isMoving || !this.selectedMoveItem;
  }

  get statusMoveTarget(): KanbanDropTarget | null {
    const item = this.selectedMoveItem;

    const status = TASK_STATUSES.find(
      (value) => value === this.moveDestinationStatus,
    );

    if (
      !item ||
      !status ||
      !this.canDragItem(item) ||
      status === item.task.status
    ) {
      return null;
    }

    return {
      status,
      anchorId: null,
      placement: 'end',
    };
  }

  private getRelativeMoveTarget(
    placement: 'before' | 'after',
  ): KanbanDropTarget | null {
    const item = this.selectedMoveItem;

    if (!item || !this.canDragItem(item)) {
      return null;
    }

    const column = this.columns.find(
      (entry) => entry.status === item.task.status,
    );

    if (!column) {
      return null;
    }

    const siblings = column.tasks.filter(
      (entry) => entry.task.projectId === item.task.projectId,
    );

    const currentIndex = siblings.findIndex(
      (entry) => entry.task.id === item.task.id,
    );

    if (currentIndex === -1) {
      return null;
    }

    const anchorIndex =
      placement === 'before' ? currentIndex - 1 : currentIndex + 1;

    const anchor = siblings[anchorIndex];

    if (!anchor) {
      return null;
    }

    return {
      status: item.task.status,
      anchorId: anchor.task.id,
      placement,
    };
  }

  get earlierMoveTarget(): KanbanDropTarget | null {
    return this.getRelativeMoveTarget('before');
  }

  get laterMoveTarget(): KanbanDropTarget | null {
    return this.getRelativeMoveTarget('after');
  }

  private hasItemWorkflowPermission(item: TaskListItem): boolean {
    const project = this.args.model.projects.find(
      (project) => project.id === item.task.projectId,
    );

    return canPerformTaskActionInProject(
      this.session.user?.role,
      'workflow',
      project,
    );
  }

  canDragItem(item: TaskListItem): boolean {
    return !this.isMoving && this.hasItemWorkflowPermission(item);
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
  updateMoveTask(value: string): void {
    if (this.isMoving) {
      return;
    }

    this.moveTaskId = value;
    this.moveStatus = '';
  }

  @action
  updateMoveStatus(value: string): void {
    if (this.isMoving) {
      return;
    }

    this.moveStatus = value;
  }

  private async moveWithoutDrag(
    target: KanbanDropTarget | null,
  ): Promise<void> {
    const item = this.selectedMoveItem;

    if (!target || !item || !this.canDragItem(item)) {
      return;
    }

    this.dragState = null;

    await this.persistMove(item, target);
  }

  @action
  async moveSelectedToStatus(): Promise<void> {
    await this.moveWithoutDrag(this.statusMoveTarget);
  }

  @action
  async moveSelectedEarlier(): Promise<void> {
    await this.moveWithoutDrag(this.earlierMoveTarget);
  }

  @action
  async moveSelectedLater(): Promise<void> {
    await this.moveWithoutDrag(this.laterMoveTarget);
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
    <div class="mt-6 min-w-0">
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
      </div>{{#if this.showMoveControls}}
        <section
          class="mb-5 rounded-card border border-border bg-surface p-4"
          aria-labelledby="kanban-move-controls-title"
          data-test-kanban-move-controls
        >
          <h2
            id="kanban-move-controls-title"
            class="font-semibold text-content"
          >
            {{t "kanban.move-controls"}}
          </h2>

          <p class="mt-1 text-sm text-muted">
            {{t "kanban.move-controls-hint"}}
          </p>

          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <Select
              @id="kanban-move-task"
              @label={{t "kanban.move-task-select"}}
              @placeholder={{t "kanban.move-task-placeholder"}}
              @value={{this.selectedMoveTaskId}}
              @options={{this.moveTaskOptions}}
              @onChange={{this.updateMoveTask}}
              @disabled={{this.isMoveTaskDisabled}}
              data-test-kanban-move-task
            />

            <Select
              @id="kanban-move-status"
              @label={{t "kanban.move-status-select"}}
              @placeholder={{t "kanban.move-status-placeholder"}}
              @value={{this.moveDestinationStatus}}
              @options={{this.moveStatusOptions}}
              @onChange={{this.updateMoveStatus}}
              @disabled={{this.isMoveStatusDisabled}}
              data-test-kanban-move-status
            />
          </div>

          <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              class="inline-flex min-h-11 items-center justify-center gap-2 rounded-button bg-brand px-4 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              aria-disabled={{if this.statusMoveTarget "false" "true"}}
              data-test-kanban-move-to-status
              {{on "click" this.moveSelectedToStatus}}
            >
              {{t "kanban.move-to-status"}}
            </button>

            <button
              type="button"
              class="inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-border px-4 py-2 text-sm font-medium text-content hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              aria-disabled={{if this.earlierMoveTarget "false" "true"}}
              data-test-kanban-move-earlier
              {{on "click" this.moveSelectedEarlier}}
            >
              <span aria-hidden="true">↑</span>
              {{t "kanban.move-earlier"}}
            </button>

            <button
              type="button"
              class="inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-border px-4 py-2 text-sm font-medium text-content hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              aria-disabled={{if this.laterMoveTarget "false" "true"}}
              data-test-kanban-move-later
              {{on "click" this.moveSelectedLater}}
            >
              <span aria-hidden="true">↓</span>
              {{t "kanban.move-later"}}
            </button>
          </div>
        </section>
      {{/if}}
      <div
        class="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-test-kanban-live-status
      >
        {{#if this.isMoving}}
          {{t "kanban.move-saving"}}
        {{else if this.moveSuccess}}
          {{t "kanban.move-success"}}
        {{/if}}
      </div>

      <div
        class="sr-only"
        role="alert"
        aria-atomic="true"
        data-test-kanban-live-error
      >
        {{#if this.moveErrorKey}}
          {{t this.moveErrorKey}}
        {{/if}}
      </div>

      {{#if this.isMoving}}
        <div
          class="mb-4 flex items-center gap-3 rounded-input border border-border bg-surface-hover p-3 text-sm text-content"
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
          data-test-kanban-move-error
        >
          {{t this.moveErrorKey}}
        </div>
      {{else if this.moveSuccess}}
        <p
          class="mb-4 text-sm font-medium text-content"
          data-test-kanban-move-success
        >
          {{t "kanban.move-success"}}
        </p>
      {{else if this.hasDraggableTasks}}
        <p class="mb-4 text-sm text-muted">
          {{t "kanban.drag-hint"}}
        </p>
      {{/if}}

      <p class="mb-2 hidden text-xs text-muted sm:block">
        {{t "kanban.scroll-hint"}}
      </p>

      <div
        class="scrollbar-thin min-w-0 max-w-full overflow-x-auto rounded-card pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        role="region"
        aria-label={{t "kanban.board-region"}}
        tabindex="0"
        data-test-kanban-scroll-region
      >
        <div
          class="grid min-w-0 grid-cols-1 gap-4 p-1 sm:min-w-[72rem] sm:grid-cols-4"
          aria-busy={{this.isMoving}}
          data-test-kanban-board
        >
          {{#each this.columns key="status" as |column|}}
            <KanbanColumnComponent
              @column={{column}}
              @isDropTarget={{this.isDropTarget column.status}}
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
    </div>
  </template>
}
