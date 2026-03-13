export interface Organization {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[];
  createdAt: string;
  updatedAt: string;
  settings?: {
    allowGuestInvites?: boolean;
    defaultBoardVisibility?: "private" | "org";
  };
}

export interface Board {
  id: string;
  name: string;
  color: string;
  description?: string;
  ownerId: string;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
  memberIds: string[];
  visibility: "private" | "org" | "public";
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in-progress" | "review" | "done";
  boardId: string;
  assigneeId?: string;
  creatorId: string;
  organizationId: string;
  dueDate?: string;
  priority: "low" | "medium" | "high";
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  type:
    | "task_created"
    | "task_updated"
    | "task_completed"
    | "board_created"
    | "board_updated"
    | "board_deleted"
    | "comment_added"
    | "task_deleted"
    | "member_added";
  userId: string;
  userName: string;
  message: string;
  createdAt: string;
  metadata?: any;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  organizationIds: string[];
  currentOrganizationId?: string;
  role: "admin" | "member" | "guest";
  createdAt: string;
  updatedAt: string;
}

export interface Invitation {
  id: string;
  email: string;
  organizationId: string;
  invitedBy: string;
  role: "member" | "guest";
  status: "pending" | "accepted" | "expired";
  createdAt: string;
  expiresAt: string;
}
