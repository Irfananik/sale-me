'use server';

import { headers } from 'next/headers';
import mongoose, { type Types } from 'mongoose';
import { revalidatePath } from 'next/cache';
import type { Document as MongoDocument } from 'mongodb';
import { auth } from '@/lib/auth';
import { scheduleNewsProfileSnapshotSync } from '@/lib/newsProfileSync';
import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';
import { HiringPipeline } from '@/models/HiringPipeline';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import { ProfileVisit } from '@/models/ProfileVisit';
import { createNotification } from '@/lib/notifications';
import { ensureUserPublicId } from '@/lib/publicId';
import { requireRoleSession } from '@/lib/authGuard';
import { formatLatestEducation } from '@/lib/profileSummary';
import { validateDataUrlImage } from '@/lib/validateDataUrlImage';
import {
  ACTIVE_PIPELINE_STATUSES,
  CANDIDATE_ACTIONABLE_PIPELINE_STATUSES,
} from '@/lib/pipelineStatus';
import {
  CandidateProfileData,
  EducationItem,
  FeaturedProjectData,
  WorkHistoryItem,
  FeedbackNoteItem,
  InterviewInviteItem,
  CommunicationReply,
  CommunicationSenderRole,
  RecruiterPublicProfile,
  EducationType,
  ProfileVisitItem,
} from '@/types';

interface RawCandidateDoc {
  _id: { toString(): string };
  userId?: string;
  fullName?: string;
  avatarUrl?: string;
  headline?: string;
  bio?: string;
  skills?: string[];
  experienceYears?: number;
  location?: string;
  availability?: CandidateProfileData['availability'];
  education?: Array<{
    entryType?: 'degree' | 'course';
    degree?: string;
    fieldOfStudy?: string;
    institution?: string;
    graduationYear?: number;
    isCurrent?: boolean;
    certificateUrl?: string;
  }>;
  educationType?: EducationType;
  practicalLearningSummary?: string;
  workHistory?: Array<{
    jobTitle?: string;
    company?: string;
    companyName?: string;
    companyWebsite?: string;
    employmentType?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    isCurrent?: boolean;
    description?: string;
  }>;
  isFreshGraduate?: boolean;
  profileViewsCount?: number;
  feedbackCount?: number;
  invitationsCount?: number;
  isVerifiedByAdmin?: boolean;
  isPublished?: boolean;
  portfolioUrl?: string;
  resumeUrl?: string;
  featuredProject?: Partial<FeaturedProjectData>;
}

interface RawFeedbackDoc {
  _id: { toString(): string };
  candidateId: { toString(): string };
  recruiterId?: string;
  hiddenForCandidate?: boolean;
  recruiterName?: string;
  companyName?: string;
  comment?: string;
  createdAt?: Date | string;
  replies?: RawReplyDoc[];
}

interface RawInviteDoc {
  _id: { toString(): string };
  candidateId: { toString(): string };
  recruiterId?: string;
  hiddenForCandidate?: boolean;
  recruiterName?: string;
  companyName?: string;
  jobRole?: string;
  message?: string;
  status?: 'pending' | 'accepted' | 'declined';
  createdAt?: Date | string;
  replies?: RawReplyDoc[];
}

interface RawReplyDoc {
  _id: { toString(): string };
  senderRole: CommunicationSenderRole;
  senderName: string;
  message: string;
  createdAt: Date | string;
}

interface RawRecruiterVerification {
  userId: string;
  isVerifiedByAdmin?: boolean;
  companyLogoUrl?: string;
}

interface RawRecruiterProfile {
  userId: string;
  fullName?: string;
  companyName?: string;
  companyWebsite?: string;
  jobTitle?: string;
  location?: string;
  bio?: string;
  avatarUrl?: string;
  companyLogoUrl?: string;
  isVerifiedByAdmin?: boolean;
}

interface RecruiterAuthUser extends MongoDocument {
  name?: string;
  image?: string | null;
  publicId?: string;
}

function serializeReplies(
  replies: RawReplyDoc[] | undefined,
  candidateIsVerified: boolean
): CommunicationReply[] {
  return (replies || [])
    .map((reply) => ({
      id: reply._id.toString(),
      senderRole: reply.senderRole,
      senderName: reply.senderName,
      ...(reply.senderRole === 'candidate' ? { candidateIsVerified } : {}),
      message: reply.message,
      createdAt: new Date(reply.createdAt).toISOString(),
    }))
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

function revalidateCandidateCommunicationPaths(): void {
  revalidatePath('/', 'layout');
  revalidatePath('/candidate');
  revalidatePath('/candidate/insights');
  revalidatePath('/candidate/invitations');
}

export interface CandidateDashboardData {
  candidate: CandidateProfileData;
  feedback: FeedbackNoteItem[];
  invitations: InterviewInviteItem[];
  recentProfileViews: ProfileVisitItem[];
  totalProfileVisits: number;
}

export interface CandidateRightSidebarStats {
  completenessScore: number;
  missingFields: string[];
  actionablePipelineCount: number;
  activePipelineCount: number;
  totalFeedbackCount: number;
  topMarketSkills: string[];
}

export interface CandidateLeftSidebarCounts {
  feedbackBadgeCount: number;
  hiringPipelineBadgeCount: number;
}

function serializeCandidate(doc: RawCandidateDoc): CandidateProfileData {
  const featuredProject = doc.featuredProject || {};
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    fullName: doc.fullName || 'Unnamed Candidate',
    isVerifiedByAdmin: doc.isVerifiedByAdmin === true,
    isPublished: doc.isPublished !== false,
    avatarUrl: doc.avatarUrl || '',
    headline: doc.headline || 'Software Developer',
    bio: doc.bio || '',
    skills: Array.isArray(doc.skills) ? doc.skills : [],
    experienceYears: typeof doc.experienceYears === 'number' ? doc.experienceYears : 0,
    location: doc.location || 'Kyoto, Japan',
    availability: doc.availability || 'actively_looking',
    education: (doc.education || []).map((edu, idx) => ({
      id: `edu-${idx}`,
      entryType: edu.entryType || 'degree',
      degree: edu.degree || '',
      ...(edu.fieldOfStudy ? { fieldOfStudy: edu.fieldOfStudy } : {}),
      institution: edu.institution || '',
      ...(typeof edu.graduationYear === 'number'
        ? { graduationYear: edu.graduationYear }
        : {}),
      ...(typeof edu.isCurrent === 'boolean' ? { isCurrent: edu.isCurrent } : {}),
      certificateUrl: edu.certificateUrl || '',
    })),
    educationType: doc.educationType || 'formal',
    practicalLearningSummary: doc.practicalLearningSummary || '',
    latestEducation: formatLatestEducation(doc.education),
    workHistory: (doc.workHistory || []).map((work, idx) => ({
      id: `work-${idx}`,
      jobTitle: work.jobTitle || '',
      company: work.company || work.companyName || '',
      companyWebsite: work.companyWebsite || '',
      employmentType: work.employmentType || 'Full-time',
      location: work.location || '',
      startDate: work.startDate || '',
      endDate: work.endDate || '',
      isCurrent: Boolean(work.isCurrent),
      description: work.description || '',
    })),
    portfolioUrl: doc.portfolioUrl || '',
    resumeUrl: doc.resumeUrl || '',
    featuredProject: {
      title: featuredProject.title || '',
      description: featuredProject.description || '',
      imageUrl: featuredProject.imageUrl || '',
      githubUrl: featuredProject.githubUrl || '',
    },
    isFreshGraduate: Boolean(doc.isFreshGraduate),
    profileViewsCount: doc.profileViewsCount || 0,
    feedbackCount: doc.feedbackCount || 0,
    invitationsCount: doc.invitationsCount || 0,
  };
}

export async function getActiveCandidateProfile(
  candidateId?: string
): Promise<CandidateProfileData | null> {
  const { session, user } = await requireRoleSession(['candidate']);
  await connectDB();

  if (candidateId) {
    const byId = await CandidateProfile.findOne({
      _id: candidateId,
      userId: session.user.id,
    }).lean<RawCandidateDoc>();
    return byId ? { ...serializeCandidate(byId), publicId: user.publicId } : null;
  }

  let ownProfile = await CandidateProfile.findOne({
    userId: session.user.id,
  }).lean<RawCandidateDoc>();

  if (!ownProfile) {
    const created = await CandidateProfile.create({
      userId: session.user.id,
      fullName: session.user.name || 'New Candidate',
      avatarUrl: session.user.image || '',
      headline: 'Full-Stack Web Developer',
      bio: '',
      skills: [],
      experienceYears: 0,
      location: 'Kyoto, Japan',
      availability: 'actively_looking',
      education: [],
      workHistory: [],
      isFreshGraduate: false,
    });
    ownProfile = created.toObject() as unknown as RawCandidateDoc;
  }

  return { ...serializeCandidate(ownProfile), publicId: user.publicId };
}

export interface UpdateCandidateProfileInput {
  fullName: string;
  avatarUrl?: string;
  headline: string;
  bio?: string;
  skills: string[];
  experienceYears: number;
  location: string;
  availability: CandidateProfileData['availability'];
  education: Omit<EducationItem, 'id'>[];
  educationType: EducationType;
  practicalLearningSummary: string;
  workHistory: Omit<WorkHistoryItem, 'id'>[];
  isFreshGraduate: boolean;
  portfolioUrl: string;
  resumeUrl: string;
  featuredProject: FeaturedProjectData;
}

function isHttpUrlOrEmpty(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateImageValue(value: string): { valid: boolean; tooLarge?: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { valid: true };
  if (trimmed.startsWith('data:')) {
    const result = validateDataUrlImage(trimmed);
    return { valid: result.valid, tooLarge: result.tooLarge };
  }
  return { valid: isHttpUrlOrEmpty(trimmed) };
}

export async function updateCandidateProfile(
  candidateId: string,
  payload: UpdateCandidateProfileInput
): Promise<{ success: boolean; error?: string; profile?: CandidateProfileData }> {
  const { session } = await requireRoleSession(['candidate']);
  try {
    await connectDB();

    const existing = await CandidateProfile.findById(candidateId);
    if (!existing) {
      return { success: false, error: 'Candidate profile not found.' };
    }

    if (existing.userId !== session.user.id) {
      return { success: false, error: 'Unauthorized to edit this profile.' };
    }

    if (!payload.fullName.trim() || !payload.headline.trim() || !payload.location.trim()) {
      return {
        success: false,
        error: 'Full name, headline, and location are required.',
      };
    }

    if (
      typeof payload.portfolioUrl !== 'string' ||
      typeof payload.resumeUrl !== 'string' ||
      (payload.avatarUrl !== undefined && typeof payload.avatarUrl !== 'string') ||
      !payload.featuredProject ||
      typeof payload.featuredProject.title !== 'string' ||
      typeof payload.featuredProject.description !== 'string' ||
      typeof payload.featuredProject.imageUrl !== 'string' ||
      typeof payload.featuredProject.githubUrl !== 'string'
    ) {
      return { success: false, error: 'Portfolio and project details are invalid.' };
    }
    if (payload.educationType !== 'formal' && payload.educationType !== 'self_taught') {
      return { success: false, error: 'Choose a valid education background type.' };
    }

    const practicalLearningSummary = (payload.practicalLearningSummary || '').trim();
    if (practicalLearningSummary.length > 240) {
      return {
        success: false,
        error: 'Practical learning summary must be 240 characters or fewer.',
      };
    }

    const portfolioUrl = payload.portfolioUrl.trim();
    const resumeUrl = payload.resumeUrl.trim();
    const githubUrl = payload.featuredProject.githubUrl.trim();
    const avatarUrl = payload.avatarUrl?.trim() || '';
    if (
      !isHttpUrlOrEmpty(portfolioUrl) ||
      !isHttpUrlOrEmpty(resumeUrl) ||
      !isHttpUrlOrEmpty(githubUrl)
    ) {
      return {
        success: false,
        error: 'Portfolio, resume, and GitHub links must be valid HTTP or HTTPS URLs.',
      };
    }

    const avatarImage = validateImageValue(avatarUrl);
    if (!avatarImage.valid) {
      return {
        success: false,
        error: avatarImage.tooLarge
          ? 'Profile photo must be 100 KB or smaller.'
          : 'Profile photo must be a supported image or an HTTP/HTTPS image URL.',
      };
    }

    const projectImage = validateImageValue(payload.featuredProject.imageUrl);
    if (projectImage.tooLarge) {
      return {
        success: false,
        error: 'Project preview image must be no larger than 100 KB.',
      };
    }
    if (!projectImage.valid) {
      return {
        success: false,
        error: 'Project preview image must be a valid image URL or Base64 image.',
      };
    }
    if (
      payload.featuredProject.title.length > 80 ||
      payload.featuredProject.description.length > 240
    ) {
      return {
        success: false,
        error: 'Project title must be 80 characters or fewer and description 240 or fewer.',
      };
    }

    const invalidCompanyWebsite = (payload.workHistory || []).some((work) => {
      if (work.companyWebsite === undefined) return false;
      return (
        typeof work.companyWebsite !== 'string' ||
        !isHttpUrlOrEmpty(work.companyWebsite)
      );
    });
    if (invalidCompanyWebsite) {
      return {
        success: false,
        error: 'Company websites must be valid HTTP or HTTPS URLs.',
      };
    }

    const invalidEducation = (payload.education || []).some((education) => {
      if (education.entryType !== 'degree' && education.entryType !== 'course') return true;
      if (education.isCurrent !== undefined && typeof education.isCurrent !== 'boolean') return true;
      const certificateUrl = education.certificateUrl || '';
      return (
        typeof certificateUrl !== 'string' ||
        !isHttpUrlOrEmpty(certificateUrl)
      );
    });
    if (invalidEducation) {
      return {
        success: false,
        error: 'Education entries must have a valid type and certificate links must use HTTP or HTTPS.',
      };
    }

    const normalizedWorkHistory = payload.isFreshGraduate
      ? []
      : (payload.workHistory || []).map((work) => ({
          jobTitle: work.jobTitle.trim(),
          company: work.company.trim(),
          companyWebsite:
            typeof work.companyWebsite === 'string' ? work.companyWebsite.trim() : '',
          location: (work.location || '').trim(),
          startDate: (work.startDate || '').trim(),
          endDate: work.isCurrent ? 'Present' : (work.endDate || '').trim(),
          isCurrent: Boolean(work.isCurrent),
          description: (work.description || '').trim(),
        }));

    const updated = await CandidateProfile.findByIdAndUpdate(
      candidateId,
      {
        $set: {
          userId: existing.userId || session.user.id,
          fullName: payload.fullName.trim(),
          avatarUrl,
          headline: payload.headline.trim(),
          bio: (payload.bio || '').trim(),
          skills: payload.skills.map((s) => s.trim()).filter(Boolean),
          experienceYears: payload.isFreshGraduate ? 0 : Math.max(0, Number(payload.experienceYears) || 0),
          location: payload.location.trim(),
          availability: payload.availability,
          education: (payload.education || []).map((edu) => ({
            entryType: edu.entryType,
            degree: edu.degree.trim(),
            fieldOfStudy: (edu.fieldOfStudy || '').trim(),
            institution: edu.institution.trim(),
            ...(typeof edu.graduationYear === 'number'
              ? { graduationYear: Number(edu.graduationYear) }
              : {}),
            isCurrent: Boolean(edu.isCurrent),
            certificateUrl: (edu.certificateUrl || '').trim(),
          })),
          educationType: payload.educationType,
          practicalLearningSummary,
          workHistory: normalizedWorkHistory,
          portfolioUrl,
          resumeUrl,
          featuredProject: {
            title: payload.featuredProject.title.trim(),
            description: payload.featuredProject.description.trim(),
            imageUrl: payload.featuredProject.imageUrl.trim(),
            githubUrl,
          },
          isFreshGraduate: Boolean(payload.isFreshGraduate),
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after', runValidators: true }
    ).lean<RawCandidateDoc>();

    if (!updated) {
      return { success: false, error: 'Failed to update candidate profile.' };
    }

    if (existing.userId === session.user.id) {
      await auth.api.updateUser({
        headers: await headers(),
        body: {
          name: payload.fullName.trim(),
          image: avatarUrl,
        },
      });
      scheduleNewsProfileSnapshotSync(
        session.user.id,
        payload.fullName.trim(),
        avatarUrl
      );
    }

    // Invalidate Talent Hub (/) and all candidate/recruiter views
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/candidate');
    revalidatePath('/candidate/profile');
    revalidatePath('/candidate/insights');
    revalidatePath('/news');
    revalidatePath(`/recruiter/candidates/${candidateId}`);

    return {
      success: true,
      profile: serializeCandidate(updated),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save profile.';
    return { success: false, error: message };
  }
}

export async function getCandidateDashboardData(): Promise<CandidateDashboardData | null> {
  const candidate = await getActiveCandidateProfile();
  if (!candidate) return null;

  await connectDB();

  const [rawFeedback, rawInvites] = await Promise.all([
    FeedbackNote.find({ candidateId: candidate.id, isFlagged: false })
      .sort({ createdAt: -1 })
      .lean<RawFeedbackDoc[]>(),
    InterviewInvite.find({
      candidateId: candidate.id,
      hiddenForCandidate: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .lean<RawInviteDoc[]>(),
  ]);
  const recruiterIds = [
    ...new Set([
      ...rawFeedback.map((note) => note.recruiterId).filter((id): id is string => Boolean(id)),
      ...rawInvites.map((invite) => invite.recruiterId).filter((id): id is string => Boolean(id)),
    ]),
  ];
  const recruiterProfiles = recruiterIds.length
    ? await RecruiterProfile.find({ userId: { $in: recruiterIds } })
        .select('userId isVerifiedByAdmin companyLogoUrl')
        .lean<RawRecruiterVerification[]>()
    : [];
  const recruiterVerificationById = new Map(
    recruiterProfiles.map((profile) => [
      profile.userId,
      profile.isVerifiedByAdmin === true,
    ])
  );
  const recruiterLogoById = new Map(
    recruiterProfiles.map((profile) => [profile.userId, profile.companyLogoUrl || ''])
  );
  const profileVisitFilter = { candidateUserId: candidate.userId || '' };
  const [totalProfileVisits, rawProfileViewsByCompany] = await Promise.all([
    ProfileVisit.countDocuments(profileVisitFilter),
    ProfileVisit.aggregate<{
      _id: string;
      visitCount: number;
      latestVisitAt: Date;
    }>([
      { $match: profileVisitFilter },
      {
        $group: {
          _id: '$companyName',
          visitCount: { $sum: 1 },
          latestVisitAt: { $max: '$visitedAt' },
        },
      },
      { $sort: { latestVisitAt: -1, _id: 1 } },
    ]),
  ]);
  const recentProfileViews: ProfileVisitItem[] = rawProfileViewsByCompany.map((visit) => ({
    id: visit._id,
    companyName: visit._id,
    visitedAt: new Date(visit.latestVisitAt).toISOString(),
    visitCount: visit.visitCount,
  }));

  const feedback: FeedbackNoteItem[] = rawFeedback.map((note) => ({
    id: note._id.toString(),
    candidateId: note.candidateId.toString(),
    recruiterId: note.recruiterId,
    hiddenForCandidate: note.hiddenForCandidate,
    recruiterName: note.recruiterName || 'Recruiter',
    companyName: note.companyName || 'Hiring Partner',
    isVerifiedByAdmin: note.recruiterId
      ? recruiterVerificationById.get(note.recruiterId) === true
      : false,
    comment: note.comment || '',
    createdAt: note.createdAt ? new Date(note.createdAt).toISOString() : '',
    replies: serializeReplies(note.replies, candidate.isVerifiedByAdmin === true),
  }));

  const invitations: InterviewInviteItem[] = rawInvites.map((invite) => ({
    id: invite._id.toString(),
    candidateId: invite.candidateId.toString(),
    recruiterId: invite.recruiterId,
    hiddenForCandidate: invite.hiddenForCandidate,
    recruiterName: invite.recruiterName || 'Recruiter',
    isVerifiedByAdmin: invite.recruiterId
      ? recruiterVerificationById.get(invite.recruiterId) === true
      : false,
    companyName: invite.companyName || 'Hiring Partner',
    companyLogoUrl: invite.recruiterId
      ? recruiterLogoById.get(invite.recruiterId) || ''
      : '',
    jobRole: invite.jobRole || 'Software Engineer',
    message: invite.message || '',
    status: invite.status || 'pending',
    createdAt: invite.createdAt ? new Date(invite.createdAt).toISOString() : '',
    replies: serializeReplies(invite.replies, candidate.isVerifiedByAdmin === true),
  }));

  return {
    candidate,
    feedback,
    invitations,
    recentProfileViews,
    totalProfileVisits,
  };
}

export async function getRecruiterPublicProfile(
  recruiterUserId: string
): Promise<RecruiterPublicProfile | null> {
  await requireRoleSession(['candidate', 'admin', 'recruiter']);
  const userId = recruiterUserId.trim();
  if (!userId) return null;

  await connectDB();
  const profile = await RecruiterProfile.findOne({ userId })
    .select(
      'userId fullName companyName companyLogoUrl companyWebsite jobTitle location bio avatarUrl isVerifiedByAdmin'
    )
    .lean<RawRecruiterProfile | null>();
  if (!profile) return null;

  let account: RecruiterAuthUser | null = null;
  if (mongoose.Types.ObjectId.isValid(userId)) {
    const database = mongoose.connection.db;
    if (!database) throw new Error('MongoDB connection is not available.');
    account = await database
      .collection<RecruiterAuthUser>('user')
      .findOne(
        { _id: new mongoose.Types.ObjectId(userId), deletedAt: null },
        { projection: { name: 1, image: 1, publicId: 1 } }
      );
  }
  if (!account) return null;
  const publicId = account.publicId || await ensureUserPublicId(userId);

  return {
    userId: profile.userId,
    publicId: publicId || undefined,
    fullName: profile.fullName?.trim() || account?.name?.trim() || 'Recruiter',
    companyName: profile.companyName?.trim() || '',
    companyLogoUrl: profile.companyLogoUrl?.trim() || '',
    companyWebsite: profile.companyWebsite?.trim() || undefined,
    jobTitle: profile.jobTitle?.trim() || '',
    location: profile.location?.trim() || '',
    bio: profile.bio?.trim() || '',
    avatarUrl: profile.avatarUrl?.trim() || account?.image || '',
    isVerifiedByAdmin: profile.isVerifiedByAdmin === true,
  };
}

export async function respondToInterviewInvite(
  inviteId: string,
  status: 'accepted' | 'declined'
): Promise<{ success: boolean; error?: string }> {
  const { session } = await requireRoleSession(['candidate']);
  try {
    await connectDB();
    const invite = await InterviewInvite.findById(inviteId).select('candidateId recruiterId companyName');
    if (!invite) {
      return { success: false, error: 'Invitation not found.' };
    }

    const ownsCandidateProfile = await CandidateProfile.exists({
      _id: invite.candidateId,
      userId: session.user.id,
    });
    if (!ownsCandidateProfile) {
      return { success: false, error: 'You are not authorized to respond to this invitation.' };
    }

    const updated = await InterviewInvite.findByIdAndUpdate(
      inviteId,
      {
        $set: {
          status,
          isReadByRecruiter: false,
        },
      },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return { success: false, error: 'Invitation not found.' };
    }
    if (updated.recruiterId) {
      await createNotification({
        recipientUserId: updated.recruiterId,
        type: 'hiring_update',
        title: 'Invitation Response',
        message: `${session.user.name || 'The candidate'} ${status} your interview invitation.`,
        actorCompanyName: updated.companyName || '',
        linkUrl: '/recruiter/invitations',
        dedupeKey: `invite_response:${inviteId}:${status}`,
      });
    }

    revalidatePath('/', 'layout');
    revalidatePath('/candidate');
    revalidatePath('/candidate/invitations');
    revalidatePath('/recruiter');
    revalidatePath('/recruiter/pipeline');
    revalidatePath('/recruiter/invitations');
    revalidatePath(`/recruiter/candidates/${updated.candidateId.toString()}`);

    return { success: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update invitation.';
    return { success: false, error: message };
  }
}

export async function getCandidateRightSidebarStats(
  candidate: CandidateProfileData
): Promise<CandidateRightSidebarStats> {
  const { session } = await requireRoleSession(['candidate']);
  await connectDB();
  const ownsProfile = await CandidateProfile.exists({
    _id: candidate.id,
    userId: session.user.id,
  });
  if (!ownsProfile) {
    throw new Error('You are not authorized to view these candidate statistics.');
  }

  // 1. Calculate real Profile Completeness %
  const checks = [
    { label: 'Profile Photo', passed: Boolean(candidate.avatarUrl?.trim()) },
    { label: 'Professional Headline', passed: Boolean(candidate.headline?.trim()) },
    { label: 'Bio Summary', passed: Boolean(candidate.bio?.trim()) },
    { label: 'Core Skills (3+)', passed: candidate.skills.length >= 3 },
    { label: 'Education History', passed: candidate.education.length > 0 },
    {
      label: 'Work History or Fresh Grad Status',
      passed: candidate.isFreshGraduate || (candidate.workHistory?.length ?? 0) > 0,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const completenessScore = Math.round((passedCount / checks.length) * 100);
  const missingFields = checks.filter((c) => !c.passed).map((c) => c.label);

  const [
    actionablePipelineCount,
    activePipelineCount,
    totalFeedbackCount,
    skillAgg,
  ] = await Promise.all([
      HiringPipeline.countDocuments({
        candidateUserId: session.user.id,
        status: { $in: CANDIDATE_ACTIONABLE_PIPELINE_STATUSES },
      }),
      HiringPipeline.countDocuments({
        candidateUserId: session.user.id,
        status: { $in: ACTIVE_PIPELINE_STATUSES },
      }),
      FeedbackNote.countDocuments({
        candidateId: candidate.id,
        isFlagged: false,
      }),
      CandidateProfile.aggregate<{ _id: string; count: number }>([
        { $unwind: '$skills' },
        { $group: { _id: '$skills', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

  return {
    completenessScore,
    missingFields,
    actionablePipelineCount,
    activePipelineCount,
    totalFeedbackCount,
    topMarketSkills: skillAgg.map((item) => item._id),
  };
}

export async function getCandidateLeftSidebarCounts(
  candidate: CandidateProfileData
): Promise<CandidateLeftSidebarCounts> {
  const { session } = await requireRoleSession(['candidate']);
  await connectDB();
  const ownsProfile = await CandidateProfile.exists({
    _id: candidate.id,
    userId: session.user.id,
  });
  if (!ownsProfile) {
    throw new Error('You are not authorized to view these candidate counts.');
  }
  const [feedbackBadgeCount, hiringPipelineBadgeCount] = await Promise.all([
    FeedbackNote.countDocuments({
      candidateId: candidate.id,
      isFlagged: false,
      isReadByCandidate: { $ne: true },
    }),
    HiringPipeline.countDocuments({
      candidateUserId: session.user.id,
      status: { $in: CANDIDATE_ACTIONABLE_PIPELINE_STATUSES },
    }),
  ]);
  return { feedbackBadgeCount, hiringPipelineBadgeCount };
}

export async function markCandidateFeedbackRead(): Promise<{
  success: boolean;
  error?: string;
}> {
  const { session } = await requireRoleSession(['candidate']);
  try {
    await connectDB();
    const candidate = await CandidateProfile.findOne({ userId: session.user.id })
      .select('_id')
      .lean<{ _id: Types.ObjectId }>();
    if (!candidate) {
      return { success: false, error: 'Candidate profile not found.' };
    }

    await FeedbackNote.updateMany(
      { candidateId: candidate._id, isFlagged: false, isReadByCandidate: { $ne: true } },
      { $set: { isReadByCandidate: true } }
    );
    revalidateCandidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to mark feedback as read.';
    return { success: false, error: message };
  }
}

export async function markCandidateInvitationsRead(): Promise<{
  success: boolean;
  error?: string;
}> {
  const { session } = await requireRoleSession(['candidate']);
  try {
    await connectDB();
    const candidate = await CandidateProfile.findOne({ userId: session.user.id })
      .select('_id')
      .lean<{ _id: Types.ObjectId }>();
    if (!candidate) {
      return { success: false, error: 'Candidate profile not found.' };
    }

    await InterviewInvite.updateMany(
      {
        candidateId: candidate._id,
        hiddenForCandidate: { $ne: true },
        isReadByCandidate: { $ne: true },
      },
      { $set: { isReadByCandidate: true } }
    );
    revalidateCandidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to mark invitations as read.';
    return { success: false, error: message };
  }
}