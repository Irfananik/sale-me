import type { AccountStatus, UserRole } from '@/types';

export interface ManagedUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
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
