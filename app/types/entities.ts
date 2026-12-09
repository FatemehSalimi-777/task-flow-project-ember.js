export type EntityId = string;

export type UserRole = 'admin' | 'manager' | 'member';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type ProjectStatus =
  'planning' | 'active' | 'on-hold' | 'completed' | 'archived';

export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'completed';

export interface Entity {
  id: EntityId;
}

export interface TimestampedEntity extends Entity {
  createdAt: string;
  updatedAt: string;
}

export interface User extends Entity {
  name: string;
  email: string;
  role: UserRole;
  avatar: string | null;
  active: boolean;
}

export interface Team extends Entity {
  name: string;
  description: string;
  leaderId: EntityId;
  memberIds: EntityId[];
}

export interface Project extends TimestampedEntity {
  name: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  color: string;
  ownerId: EntityId;
  teamId: EntityId;
  memberIds: EntityId[];
  startDate: string | null;
  dueDate: string | null;
}

export interface Task extends TimestampedEntity {
  projectId: EntityId;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId: EntityId | null;
  reporterId: EntityId;
  tags: string[];
  position: number;
  estimatedHours: number;
  dueDate: string | null;
}

export interface Comment extends TimestampedEntity {
  taskId: EntityId;
  authorId: EntityId;
  body: string;
}

export type NotificationType =
  | 'task-assigned'
  | 'task-updated'
  | 'comment-added'
  | 'deadline-reminder'
  | 'project-updated';

export interface Notification extends Entity {
  userId: EntityId;
  type: NotificationType;
  entityType: 'project' | 'task' | 'comment';
  entityId: EntityId;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog extends Entity {
  userId: EntityId;
  projectId: EntityId;
  action: 'created' | 'updated' | 'deleted';
  entityType: 'project' | 'task' | 'comment';
  entityId: EntityId;
  createdAt: string;
}

export interface EntityMap {
  users: User;
  teams: Team;
  projects: Project;
  tasks: Task;
  comments: Comment;
  notifications: Notification;
  activityLogs: ActivityLog;
}

export type ResourceName = keyof EntityMap;

export type CreatePayload<K extends ResourceName> = Omit<EntityMap[K], 'id'>;

export type UpdatePayload<K extends ResourceName> = Partial<CreatePayload<K>>;
