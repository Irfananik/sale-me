export type UserRole = 'candidate' | 'recruiter' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'pending_approval';

export interface EducationItem {
  id: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  graduationYear: number;
}

export interface FeedbackNoteItem {
  id: string;
  candidateId?: string;
  recruiterName: string;
  companyName: string;
  comment: string;
  createdAt: string;
}

export interface InterviewInviteItem {
  id: string;
  candidateId?: string;
  companyName: string;
  recruiterName: string;
  jobRole: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: string;
  sentAt?: string;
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
  companyName: string;
  industry: string;
  companySize: string;
  location: string;
  hiringFocus: string[];
  about: string;
}