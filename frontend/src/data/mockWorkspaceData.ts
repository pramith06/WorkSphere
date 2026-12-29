import type {
  ActivityEvent,
  NotificationItem,
  Team,
  TeamMember,
  UserProfileSettings,
} from "../types/domain";

/**
 * Week 3 Mock Workspace Data for features WITHOUT backend APIs yet:
 * - Teams & Member directory (Week 4–5)
 * - Activity feed & Notifications (Week 6)
 * - User profile preferences (Week 4 Auth)
 *
 * Organizations, Projects, and Tasks are fetched from FastAPI + PostgreSQL.
 */

export const MOCK_MEMBERS: TeamMember[] = [
  {
    id: "usr-1",
    name: "Aarav Mehta",
    email: "aarav.mehta@worksphere.io",
    role: "Workspace Owner",
    title: "Engineering Lead",
    avatarColor: "bg-indigo-600",
    initials: "AM",
  },
  {
    id: "usr-2",
    name: "Maya Lin",
    email: "maya.lin@worksphere.io",
    role: "Product Manager",
    title: "Senior Product Manager",
    avatarColor: "bg-emerald-600",
    initials: "ML",
  },
  {
    id: "usr-3",
    name: "Liam O'Connor",
    email: "liam.oconnor@worksphere.io",
    role: "Member",
    title: "Staff Frontend Engineer",
    avatarColor: "bg-sky-600",
    initials: "LO",
  },
  {
    id: "usr-4",
    name: "Sofia Alvarez",
    email: "sofia.alvarez@worksphere.io",
    role: "Member",
    title: "Product Designer",
    avatarColor: "bg-violet-600",
    initials: "SA",
  },
  {
    id: "usr-5",
    name: "Noah Patel",
    email: "noah.patel@worksphere.io",
    role: "Member",
    title: "Backend Architect",
    avatarColor: "bg-amber-600",
    initials: "NP",
  },
  {
    id: "usr-6",
    name: "Chloe Kim",
    email: "chloe.kim@worksphere.io",
    role: "Viewer",
    title: "QA Lead",
    avatarColor: "bg-rose-600",
    initials: "CK",
  },
];

export const INITIAL_USER_PROFILE: UserProfileSettings = {
  name: "Aarav Mehta",
  email: "aarav.mehta@worksphere.io",
  jobTitle: "Engineering Lead",
  initials: "AM",
  avatarColor: "bg-indigo-600",
  appearance: "light",
  density: "comfortable",
  emailDigest: true,
};

export const INITIAL_TEAMS: Team[] = [
  {
    id: "team-1",
    name: "Core Platform",
    description:
      "Owns multi-tenant API architecture, authentication boundaries, and database reliability.",
    leadId: "usr-5",
    memberIds: ["usr-1", "usr-5", "usr-6"],
  },
  {
    id: "team-2",
    name: "Product Experience",
    description:
      "Designs and builds the WorkSphere web application, design system, and Kanban workflows.",
    leadId: "usr-3",
    memberIds: ["usr-2", "usr-3", "usr-4", "usr-1"],
  },
  {
    id: "team-3",
    name: "AI & Insights",
    description:
      "Prepares human-in-the-loop AI task generation, summarization, and workspace analytics.",
    leadId: "usr-2",
    memberIds: ["usr-2", "usr-5", "usr-4"],
  },
];

export const INITIAL_ACTIVITY: ActivityEvent[] = [
  {
    id: "act-1",
    actorId: "usr-5",
    action: "configured repositories and Alembic migrations for",
    targetTitle: "WorkSphere Backend Foundation",
    timestamp: "Today",
  },
  {
    id: "act-2",
    actorId: "usr-3",
    action: "connected TanStack Query services for",
    targetTitle: "Projects & Tasks API Integration",
    timestamp: "Today",
  },
  {
    id: "act-3",
    actorId: "usr-2",
    action: "reviewed Week 3 milestones for",
    targetTitle: "Core Platform Roadmap",
    timestamp: "Yesterday",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    type: "task_assigned",
    title: "Notification inbox preview",
    message:
      "Real-time WebSocket and database-backed notifications will be implemented in Week 6.",
    timestamp: "Just now",
    read: false,
  },
  {
    id: "notif-2",
    type: "project_created",
    title: "Backend API foundation ready",
    message:
      "Organizations, Projects, and Tasks endpoints are now available under /api/v1.",
    timestamp: "1 hour ago",
    read: false,
  },
  {
    id: "notif-3",
    type: "task_completed",
    title: "Week 2 UI Shell completed",
    message:
      "Reusable UI primitives and layout shell are ready for live API integration.",
    timestamp: "Yesterday",
    read: true,
  },
];
