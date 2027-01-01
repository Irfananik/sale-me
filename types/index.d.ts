export type UserRole = 'candidate' | 'recruiter' | 'admin';
export type PreferredTheme = 'light' | 'dark' | 'system';
export type PreferredLocale = 'en' | 'ja';
export type NotificationType =
  | 'profile_visit'
  | 'invite_received'
  | 'assessment_assigned'
  | 'deadline_reminder'
  | 'deadline_missed'
  | 'hiring_update'
  | 'news_posted'
  | 'message'
  | 'admin_message';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl: string;
  actorCompanyName: string;
  isRead: boolean;
  createdAt: string;
  pipelineId?: string;
  candidateId?: string;
}

export interface ProfileVisitItem {
  id: string;
  companyName: string;
  visitedAt: string;
  visitCount: number;
}

export type HiringTrack = 'assessment_first' | 'direct_interview';
export type HiringPipelineStatus =
  | 'invited'
  | 'slot_selected'
  | 'assessment_in_progress'
  | 'assessment_completed'
  | 'interview_slots_proposed'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'offer_sent'
  | 'hired'
  | 'rejected'
  | 'no_show';
export type AssessmentQuestionType = 'mcq' | 'short_answer';

export interface AssessmentQuestionDraft {
  localId: string;
  type: AssessmentQuestionType;
  prompt: string;
  points: number;
  options: string[];
  correctOptionIndex: number | null;
  expectedKeywords: string[];
}

export interface AssessmentQuestionPublic {
  questionId: string;
  type: AssessmentQuestionType;
  prompt: string;
  points: number;
  options: string[];
}

export interface AssessmentBuilderItem {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScorePercent: number;
  questions: Array<AssessmentQuestionDraft & { questionId: string }>;
  createdAt: string;
}

export interface AssessmentSlotItem {
  slotId: string;
  startAt: string;
  endAt: string;
  isBooked: boolean;
}

export interface SelectedAssessmentSlot {
  slotId: string;
  startAt: string;
  endAt: string;
}

export interface InterviewDetailsItem {
  meetingUrl: string;
  locationOrPlatform: string;
  formalMessage: string;
  sharedAt: string | null;
  completedAt?: string | null;
}

export interface InterviewHistoryItem {
  round: number;
  scheduledAt?: string | null;
  platform?: string;
  meetingLink?: string;
  formalMessage?: string;
  completedAt: string;
}

export interface AssessmentAnswerDraft {
  questionId: string;
  selectedOptionIndex?: number;
  writtenAnswer?: string;
}

export interface AssessmentAnswerResult extends AssessmentAnswerDraft {
  pointsAwarded: number;
  isGraded: boolean;
}

export interface AssessmentResultItem {
  scoreEarned: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  gradingStatus: 'graded' | 'pending_review';
  passingScorePercent?: number;
  autoSubmitted: boolean;
  submittedAt: string;
  answers: AssessmentAnswerResult[];
}

export interface AssessmentAttemptItem {
  pipelineId: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScorePercent: number;
  startedAt: string;
  expiresAt: string;
  questions: AssessmentQuestionPublic[];
  result: AssessmentResultItem | null;
}

export interface PipelineAssessmentQuestion {
  questionId: string;
  type: AssessmentQuestionType;
  prompt: string;
  points: number;
  options?: string[];
}

export interface HiringPipelineItem {
  id: string;
  recruiterUserId: string;
  candidateUserId: string;
  candidateName: string;
  candidatePublicId?: string;
  candidateIsVerifiedByAdmin: boolean;
  recruiterName: string;
  recruiterPublicId?: string;
  companyName: string;
  roleTitle: string;
  track: HiringTrack;
  status: HiringPipelineStatus;
  currentRound?: number;
  interviewHistory?: InterviewHistoryItem[];
  assessmentId?: string;
  assessmentTitle?: string;
  assessmentDurationMinutes?: number;
  proposedSlots: AssessmentSlotItem[];
  selectedSlot: SelectedAssessmentSlot | null;
  assessmentResult: AssessmentResultItem | null;
  assessmentQuestions: PipelineAssessmentQuestion[];
  recruiterConfirmedAt: string | null;
  candidateConfirmedAt: string | null;
  outcomeReason: string;
  interviewDetails: InterviewDetailsItem;
  interviewStartedAt: string | null;
  interviewCompletedAt: string | null;
  updatedAt: string;
}

export interface CareerFunnelData {
  invitesReceived: number;
  assessmentsTaken: number;
  averageAssessmentScorePercent: number;
  interviewsAttended: number;
  offersReceived: number;
  hired: number;
  rejected: number;
  noShows: number;
}

export interface HiringFunnelData {
  invitationsSent: number;
  assessmentsTaken: number;
  interviewsConducted: number;
  offersOrHired: number;
  rejections: number;
  candidateNoShows: number;
}

export interface HiringPipelineAuditItem {
  id: string;
  candidateName: string;
  candidatePublicId?: string;
  recruiterName: string;
  recruiterPublicId?: string;
  companyName: string;
  roleTitle: string;
  track: HiringTrack;
  status: HiringPipelineStatus;
  assessmentTitle?: string;
  scoreEarned: number | null;
  maxScore: number | null;
  recruiterConfirmedAt: string | null;
  candidateConfirmedAt: string | null;
  updatedAt: string;
}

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
  publicId?: string;
  isVerifiedByAdmin?: boolean;
  isPublished?: boolean;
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
  publicId?: string;
  headline: string;
  skills: string[];
  isVerifiedByAdmin: boolean;
  note: string;
  savedAt: string;
  hasInvited: boolean;
  activePipelineStatus?: HiringPipelineStatus;
}

export interface RecruiterDashboardData {
  shortlistedCandidates: ShortlistedCandidateItem[];
}

export interface RecruiterProfileData {
  id: string;
  userId: string;
  fullName: string;
  publicId?: string;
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
  publicId?: string;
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
  publicId?: string;
  avatarUrl: string;
  jobTitle: string;
  bio: string;
}

export interface AdminRosterItem {
  userId: string;
  email: string;
  fullName: string;
  publicId?: string;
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