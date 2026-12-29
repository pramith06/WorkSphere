export type {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "./api";

export type NotificationType =
  | "task_assigned"
  | "task_completed"
  | "project_created"
  | "upcoming_deadline";

export type AppearanceTheme = "light" | "soft_gray";

export type DensityMode = "comfortable" | "compact";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  avatarColor: string;
  initials: string;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  leadId: string;
  memberIds: string[];
}

export interface ActivityEvent {
  id: string;
  actorId: string;
  action: string;
  targetTitle: string;
  projectId?: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  projectId?: string;
  taskId?: string;
}

export interface UserProfileSettings {
  name: string;
  email: string;
  jobTitle: string;
  initials: string;
  avatarColor: string;
  appearance: AppearanceTheme;
  density: DensityMode;
  emailDigest: boolean;
}
