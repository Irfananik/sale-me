export type UserRole = 'candidate' | 'recruiter' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'pending_approval';

export interface EducationItem {
  id: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  graduationYear: number;
}

export type CommunicationSenderRole = 'candidate' | 'recruiter' | 'admin';

export interface CommunicationReply {
  id: string;
  senderRole: CommunicationSenderRole;
  senderName: string;
  candidateIsVerified?: boolean;
  message: string;
  createdAt: string;
}

export interface FeedbackNoteItem {
  id: string;
  candidateId?: string;
  recruiterId?: string;
  hiddenForCandidate?: boolean;
  recruiterName: string;
  companyName: string;
  isVerifiedByAdmin?: boolean;
  comment: string;
  createdAt: string;
  replies: CommunicationReply[];
}

export interface InterviewInviteItem {
  id: string;
  candidateId?: string;
  recruiterId?: string;
  hiddenForCandidate?: boolean;
  companyName: string;
  recruiterName: string;
  isVerifiedByAdmin?: boolean;
  jobRole: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: string;
  sentAt?: string;
  replies: CommunicationReply[];
}

export interface WorkHistoryItem {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
}

export interface CandidateProfileData {
  id: string;
  fullName: string;
  isVerifiedByAdmin?: boolean;
  avatarUrl?: string;
  headline: string;
  bio: string;
  skills: string[];
  experienceYears: number;
  location: string;
  availability: 'actively_looking' | 'open_to_offers' | 'not_available';
  education: EducationItem[];
  workHistory?: WorkHistoryItem[];
  isFreshGraduate?: boolean;
  profileViewsCount: number;
  feedbackCount: number;
  invitationsCount: number;
}

export interface RecruiterProfileData {
  id: string;
  userId: string;
  fullName: string;
  isVerifiedByAdmin?: boolean;
  avatarUrl: string;
  companyName: string;
  companyWebsite: string;
  jobTitle: string;
  location: string;
  bio: string;
  hiringFocus: string[];
}

export interface RecruiterPublicProfile {
  userId: string;
  fullName: string;
  companyName: string;
  companyWebsite?: string;
  jobTitle: string;
  location: string;
  bio: string;
  avatarUrl: string;
  isVerifiedByAdmin: boolean;
}

export interface AdminProfileItem {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  bio: string;
}

export interface AdminRosterItem {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  status: AccountStatus;
}

export interface AdminMessageThreadItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'candidate' | 'recruiter';
  subject: string;
  reason: string;
  initiatedBy: 'admin' | 'user';
  status: 'open' | 'resolved';
  isUrgent: boolean;
  isReadByUser: boolean;
  isReadByAdmin: boolean;
  replies: CommunicationReply[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformAnnouncementItem {
  id: string;
  title: string;
  message: string;
  audience: 'all' | 'candidate' | 'recruiter';
  severity: 'info' | 'warning' | 'urgent';
  createdByAdminName: string;
  createdAt: string;
  isRead?: boolean;
}

export interface AdminInvitationOverviewItem {
  id: string;
  recruiterName: string;
  recruiterEmail: string;
  companyName: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  status: 'pending' | 'accepted' | 'declined';
  hiddenForCandidate: boolean;
  createdAt: string;
}

export interface RecruiterCommunicationCandidate {
  id: string;
  fullName: string;
  avatarUrl: string;
  headline: string;
}

export interface RecruiterFeedbackThread extends FeedbackNoteItem {
  candidate: RecruiterCommunicationCandidate;
}

export interface RecruiterInterviewThread extends InterviewInviteItem {
  candidate: RecruiterCommunicationCandidate;
}

export interface RecruiterCommunications {
  feedback: RecruiterFeedbackThread[];
  invitations: RecruiterInterviewThread[];
}