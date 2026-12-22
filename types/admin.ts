import type {
  AccountStatus,
  AdminInvitationOverviewItem,
  AdminMessageThreadItem,
  AdminProfileItem,
  AdminRosterItem,
  PlatformAnnouncementItem,
  UserRole,
} from '@/types';

export interface ManagedUserRow {
  id: string;
  name: string;
  publicId?: string;
  email: string;
  avatarUrl: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
  isPersonalEmail: boolean;
  candidateProfileId: string | null;
  isPublished: boolean;
  isVerifiedByAdmin: boolean;
  companyName: string;
  recruiterProfileId?: string;
  isRecruiterVerified?: boolean;
}

export interface AdminFeedbackRow {
  id: string;
  candidateName: string;
  recruiterName: string;
  companyName: string;
  comment: string;
  createdAt: string;
  isFlagged: boolean;
}

export interface AdminActivityRow {
  id: string;
  adminName: string;
  description: string;
  createdAt: string;
}

export interface AdminDashboardData {
  currentAdmin: AdminProfileItem;
  adminRoster: AdminRosterItem[];
  users: ManagedUserRow[];
  invitations: AdminInvitationOverviewItem[];
  comments: AdminFeedbackRow[];
  messageThreads: AdminMessageThreadItem[];
  announcements: PlatformAnnouncementItem[];
  activities: AdminActivityRow[];
}
