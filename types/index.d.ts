export type UserRole = 'candidate' | 'recruiter' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'pending_approval';

export interface EducationItem {
  id: string;
  entryType: 'degree' | 'course';
  degree: string;
  fieldOfStudy?: string;
  institution: string;
  graduationYear?: number;
  isCurrent?: boolean;
  certificateUrl: string;
}

export type EducationType = 'formal' | 'self_taught';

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
  companyLogoUrl?: string;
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
  companyWebsite: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
}

export interface LatestEducationSummary {
  summary: string;
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  graduationYear?: number;
  isCurrent: boolean;
}

export interface FeaturedProjectData {
  title: string;
  description: string;
  imageUrl: string;
  githubUrl: string;
}

export interface CandidateProfileData {
  id: string;
  userId?: string;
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
  educationType: EducationType;
  practicalLearningSummary: string;
  latestEducation: LatestEducationSummary | null;
  workHistory?: WorkHistoryItem[];
  portfolioUrl: string;
  resumeUrl: string;
  featuredProject: FeaturedProjectData;
  isFreshGraduate?: boolean;
  profileViewsCount: number;
  feedbackCount: number;
  invitationsCount: number;
}

export interface ShortlistedCandidateItem {
  candidateUserId: string;
  candidateId: string;
  fullName: string;
  headline: string;
  skills: string[];
  isVerifiedByAdmin: boolean;
  note: string;
  savedAt: string;
  hasInvited: boolean;
}

export interface RecruiterDashboardData {
  shortlistedCandidates: ShortlistedCandidateItem[];
}

export interface RecruiterProfileData {
  id: string;
  userId: string;
  fullName: string;
  isVerifiedByAdmin?: boolean;
  avatarUrl: string;
  companyLogoUrl: string;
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
  companyLogoUrl?: string;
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
  companyLogoUrl?: string;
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
  isVerifiedByAdmin: boolean;
  latestEducation: LatestEducationSummary | null;
  workHistory: WorkHistoryItem[];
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