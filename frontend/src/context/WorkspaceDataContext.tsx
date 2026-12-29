import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  INITIAL_ACTIVITY,
  INITIAL_NOTIFICATIONS,
  INITIAL_TEAMS,
  INITIAL_USER_PROFILE,
  MOCK_MEMBERS,
} from "../data/mockWorkspaceData";
import type {
  ActivityEvent,
  NotificationItem,
  Team,
  TeamMember,
  UserProfileSettings,
} from "../types/domain";

export interface CreateTeamInput {
  name: string;
  description: string;
  leadId: string;
  memberIds: string[];
}

interface WorkspaceDataContextValue {
  members: TeamMember[];
  teams: Team[];
  activity: ActivityEvent[];
  notifications: NotificationItem[];
  profile: UserProfileSettings;
  unreadNotificationsCount: number;
  getMemberById: (id: string | null | undefined) => TeamMember | undefined;
  createTeam: (input: CreateTeamInput) => Team;
  addLocalActivity: (action: string, targetTitle: string, projectId?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateProfile: (next: UserProfileSettings) => void;
}

const WorkspaceDataContext = createContext<WorkspaceDataContextValue | null>(
  null
);

/**
 * Holds client-only Week 2/3 state for features without backend endpoints yet
 * (Teams, Notifications, Activity feed, Profile preferences).
 * Organizations, Projects, and Tasks are managed via TanStack Query + FastAPI.
 */
export function WorkspaceDataProvider({ children }: { children: ReactNode }) {
  const [members] = useState<TeamMember[]>(MOCK_MEMBERS);
  const [teams, setTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [activity, setActivity] = useState<ActivityEvent[]>(INITIAL_ACTIVITY);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [profile, setProfile] = useState<UserProfileSettings>(
    INITIAL_USER_PROFILE
  );

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const getMemberById = useCallback(
    (id: string | null | undefined) => (id ? memberMap.get(id) : undefined),
    [memberMap]
  );

  const addLocalActivity = useCallback(
    (action: string, targetTitle: string, projectId?: string) => {
      setActivity((prev) => [
        {
          id: `act-${Date.now()}`,
          actorId: "usr-1",
          action,
          targetTitle,
          projectId,
          timestamp: "Just now",
        },
        ...prev,
      ]);
    },
    []
  );

  const createTeam = useCallback((input: CreateTeamInput): Team => {
    const uniqueMembers = Array.from(
      new Set([input.leadId, ...input.memberIds])
    );
    const newTeam: Team = {
      id: `team-${Date.now()}`,
      name: input.name.trim(),
      description: input.description.trim(),
      leadId: input.leadId,
      memberIds: uniqueMembers,
    };

    setTeams((prev) => [...prev, newTeam]);
    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        actorId: "usr-1",
        action: "created team",
        targetTitle: newTeam.name,
        timestamp: "Just now",
      },
      ...prev,
    ]);

    return newTeam;
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const updateProfile = useCallback((next: UserProfileSettings) => {
    setProfile(next);
  }, []);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: WorkspaceDataContextValue = useMemo(
    () => ({
      members,
      teams,
      activity,
      notifications,
      profile,
      unreadNotificationsCount,
      getMemberById,
      createTeam,
      addLocalActivity,
      markNotificationRead,
      markAllNotificationsRead,
      updateProfile,
    }),
    [
      members,
      teams,
      activity,
      notifications,
      profile,
      unreadNotificationsCount,
      getMemberById,
      createTeam,
      addLocalActivity,
      markNotificationRead,
      markAllNotificationsRead,
      updateProfile,
    ]
  );

  return (
    <WorkspaceDataContext.Provider value={value}>
      {children}
    </WorkspaceDataContext.Provider>
  );
}

export function useWorkspace(): WorkspaceDataContextValue {
  const ctx = useContext(WorkspaceDataContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceDataProvider");
  }
  return ctx;
}
