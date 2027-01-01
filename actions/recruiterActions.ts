'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import mongoose from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { auth } from '@/lib/auth';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';
import { HiringPipeline } from '@/models/HiringPipeline';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import { ensureUserPublicId } from '@/lib/publicId';
import { scheduleNewsProfileSnapshotSync } from '@/lib/newsProfileSync';
import { createNotification } from '@/lib/notifications';
import { formatLatestEducation } from '@/lib/profileSummary';
import {
  ACTIVE_PIPELINE_STATUSES,
  RECRUITER_ACTIONABLE_PIPELINE_STATUSES,
} from '@/lib/pipelineStatus';
import { validateDataUrlImage } from '@/lib/validateDataUrlImage';
import type {
  CandidateProfileData,
  CommunicationReply,
  CommunicationSenderRole,
  RecruiterCommunications,
  ShortlistedCandidateItem,
  RecruiterProfileData,
  HiringPipelineStatus,
} from '@/types';

export interface CandidateFilterParams {
  query?: string;
  skill?: string;
  availability?: string;
  location?: string;
}

export interface RecruiterRightSidebarStats {
  totalCandidates: number;
  activelyLookingCount: number;
  freshGraduatesCount: number;
  totalInvitesSent: number;
  topSkills: Array<{ skill: string; count: number }>;
}

export interface RecruiterLeftSidebarCounts {
  feedbackRepliesCount: number;
  actionablePipelineCount: number;
}

export interface RecruiterOverviewStats {
  totalInvitesSent: number;
  pendingReplies: number;
  acceptedInterviews: number;
  totalFeedbackNotesGiven: number;
}

export interface UpdateRecruiterProfileInput {
  fullName: string;
  avatarUrl?: string;
  companyLogoUrl?: string;
  companyName: string;
  companyWebsite?: string;
  jobTitle: string;
  location: string;
  bio?: string;
  hiringFocus: string[];
}

interface RawEducation {
  entryType?: 'degree' | 'course';
  degree?: string;
  fieldOfStudy?: string;
  institution?: string;
  graduationYear?: number;
  isCurrent?: boolean;
  certificateUrl?: string;
}

interface RawWorkHistory {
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
}

interface RawCandidateDoc {
  _id: { toString(): string };
  userId?: string;
  publicId?: string;
  fullName?: string;
  avatarUrl?: string;
  headline?: string;
  bio?: string;
  skills?: string[];
  experienceYears?: number;
  location?: string;
  availability?: CandidateProfileData['availability'];
  education?: RawEducation[];
  educationType?: 'formal' | 'self_taught';
  practicalLearningSummary?: string;
  workHistory?: RawWorkHistory[];
  isFreshGraduate?: boolean;
  profileViewsCount?: number;
  feedbackCount?: number;
  invitationsCount?: number;
  isVerifiedByAdmin?: boolean;
  portfolioUrl?: string;
  resumeUrl?: string;
  featuredProject?: {
    title?: string;
    description?: string;
    imageUrl?: string;
    githubUrl?: string;
  };
}

interface CandidateUserDocument extends MongoDocument {
  _id: { toString(): string };
  id?: string;
  deletedAt?: Date | null;
}

interface RawFeedbackDoc {
  _id: { toString(): string };
  candidateId: { toString(): string };
  recruiterId?: string;
  recruiterName?: string;
  isVerifiedByAdmin?: boolean;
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
  isVerifiedByAdmin?: boolean;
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

interface ReplyOwnershipDoc {
  _id: { toString(): string };
  senderRole: CommunicationSenderRole;
  senderName: string;
}

interface DeletableFeedbackDoc {
  candidateId: { toString(): string };
  recruiterId?: string;
  recruiterName?: string;
  replies?: ReplyOwnershipDoc[];
}

interface DeletableInviteDoc extends DeletableFeedbackDoc {
  hiddenForCandidate?: boolean;
}

interface RawRecruiterProfile {
  _id: { toString(): string };
  userId: string;
  fullName: string;
  avatarUrl?: string;
  companyLogoUrl?: string;
  companyName: string;
  companyWebsite?: string;
  jobTitle?: string;
  location?: string;
  bio?: string;
  hiringFocus?: string[];
  isVerifiedByAdmin?: boolean;
  shortlistedCandidates?: RawShortlistedCandidate[];
  savedCandidateIds?: string[];
}

interface RawShortlistedCandidate {
  candidateUserId?: string;
  note?: string;
  savedAt?: Date | string;
}

interface RawRecruiterVerification {
  userId: string;
  isVerifiedByAdmin?: boolean;
}

interface RawCandidateSummary {
  _id: { toString(): string };
  userId?: string;
  fullName?: string;
  avatarUrl?: string;
  headline?: string;
  isVerifiedByAdmin?: boolean;
  education?: RawEducation[];
  workHistory?: RawWorkHistory[];
}

function serializeReplies(
  replies: RawReplyDoc[] | undefined,
  candidateIsVerified = false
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

function serializeRecruiterProfile(
  profile: RawRecruiterProfile
): RecruiterProfileData {
  return {
    id: profile._id.toString(),
    userId: profile.userId,
    fullName: profile.fullName,
    isVerifiedByAdmin: profile.isVerifiedByAdmin === true,
    avatarUrl: profile.avatarUrl || '',
    companyLogoUrl: profile.companyLogoUrl || '',
    companyName: profile.companyName,
    companyWebsite: profile.companyWebsite || '',
    jobTitle: profile.jobTitle || 'Technical Recruiter',
    location: profile.location || 'Kyoto, Japan',
    bio: profile.bio || '',
    hiringFocus: profile.hiringFocus || [],
  };
}

function isValidRecruiterImage(value: string): { valid: boolean; tooLarge?: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { valid: true };
  if (trimmed.startsWith('data:')) {
    const result = validateDataUrlImage(trimmed);
    return { valid: result.valid, tooLarge: result.tooLarge };
  }
  try {
    const url = new URL(trimmed);
    return {
      valid: (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname),
    };
  } catch {
    return { valid: false };
  }
}

function mapCandidateDoc(doc: RawCandidateDoc): CandidateProfileData {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    fullName: doc.fullName || 'Unnamed Candidate',
    publicId: doc.publicId,
    isVerifiedByAdmin: doc.isVerifiedByAdmin === true,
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
      title: doc.featuredProject?.title || '',
      description: doc.featuredProject?.description || '',
      imageUrl: doc.featuredProject?.imageUrl || '',
      githubUrl: doc.featuredProject?.githubUrl || '',
    },
    isFreshGraduate: Boolean(doc.isFreshGraduate),
    profileViewsCount: doc.profileViewsCount || 0,
    feedbackCount: doc.feedbackCount || 0,
    invitationsCount: doc.invitationsCount || 0,
  };
}

async function getActiveCandidateUserIds(): Promise<Set<string>> {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }

  const accounts = await database
    .collection<CandidateUserDocument>('user')
    .find(
      { role: 'candidate', status: { $ne: 'suspended' }, deletedAt: null },
      { projection: { _id: 1, id: 1 } }
    )
    .toArray();
  const candidateUserIds = new Set<string>();
  for (const account of accounts) {
    if (typeof account.id === 'string' && account.id) {
      candidateUserIds.add(account.id);
    }
    if (account._id) {
      candidateUserIds.add(String(account._id));
    }
  }
  return candidateUserIds;
}

async function attachCandidatePublicIds(
  docs: RawCandidateDoc[]
): Promise<CandidateProfileData[]> {
  return Promise.all(
    docs.map(async (doc) => {
      const publicId = doc.userId ? await ensureUserPublicId(doc.userId) : null;
      return mapCandidateDoc({ ...doc, publicId: publicId || undefined });
    })
  );
}

function getStoredShortlistIds(profile: RawRecruiterProfile): string[] {
  return [
    ...new Set([
      ...(profile.shortlistedCandidates || [])
        .map((item) => item.candidateUserId)
        .filter((id): id is string => Boolean(id)),
      ...(profile.savedCandidateIds || []).filter(Boolean),
    ]),
  ];
}

async function findShortlistedCandidateDocs(
  profile: RawRecruiterProfile
): Promise<RawCandidateDoc[]> {
  const shortlistIds = getStoredShortlistIds(profile);
  if (shortlistIds.length === 0) return [];

  const activeCandidateUserIds = await getActiveCandidateUserIds();
  const objectIds = shortlistIds
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  const clauses: Record<string, unknown>[] = [
    { userId: { $in: shortlistIds } },
  ];
  if (objectIds.length > 0) {
    clauses.push({ _id: { $in: objectIds } });
  }

  const docs = await CandidateProfile.find({
    isPublished: { $ne: false },
    $or: clauses,
  })
    .select('_id userId fullName headline skills isVerifiedByAdmin')
    .lean<RawCandidateDoc[]>();

  return docs.filter(
    (doc) => Boolean(doc.userId) && activeCandidateUserIds.has(doc.userId || '')
  );
}

export async function getFilteredCandidates(
  filters?: CandidateFilterParams
): Promise<CandidateProfileData[]> {
  await connectDB();
  const candidateUserIds = await getActiveCandidateUserIds();
  if (candidateUserIds.size === 0) return [];

  const mongoQuery: Record<string, unknown> = {
    userId: { $in: Array.from(candidateUserIds) },
    isPublished: { $ne: false },
  };

  if (filters?.availability && filters.availability !== 'all') {
    mongoQuery.availability = filters.availability;
  }

  if (filters?.location?.trim()) {
    mongoQuery.location = { $regex: filters.location.trim(), $options: 'i' };
  }

  if (filters?.skill?.trim()) {
    mongoQuery.skills = { $regex: `^${filters.skill.trim()}$`, $options: 'i' };
  }

  if (filters?.query?.trim()) {
    const regex = { $regex: filters.query.trim(), $options: 'i' };
    mongoQuery.$or = [
      { fullName: regex },
      { headline: regex },
      { bio: regex },
      { skills: regex },
      { location: regex },
    ];
  }

  const docs = await CandidateProfile.find(mongoQuery)
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean<RawCandidateDoc[]>();

  return attachCandidatePublicIds(docs);
}

export async function getCandidateById(candidateId: string, incrementView = false) {
  await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });
  await connectDB();
  const candidateUserIds = await getActiveCandidateUserIds();
  if (candidateUserIds.size === 0) return null;
  const candidateFilter = {
    _id: candidateId,
    userId: { $in: Array.from(candidateUserIds) },
    isPublished: { $ne: false },
  };

  const doc = incrementView
    ? await CandidateProfile.findOneAndUpdate(
        candidateFilter,
        { $inc: { profileViewsCount: 1 } },
        { returnDocument: 'after' }
      ).lean<RawCandidateDoc>()
    : await CandidateProfile.findOne(candidateFilter).lean<RawCandidateDoc>();

  if (!doc) return null;

  const [feedback, invitations, totalCandidates] = await Promise.all([
    FeedbackNote.find({ candidateId, isFlagged: false })
      .sort({ createdAt: -1 })
      .lean<RawFeedbackDoc[]>(),
    InterviewInvite.find({ candidateId })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean<RawInviteDoc[]>(),
    CandidateProfile.countDocuments({
      userId: { $in: Array.from(candidateUserIds) },
      isPublished: { $ne: false },
    }),
  ]);
  const recruiterIds = [
    ...new Set([
      ...feedback.map((note) => note.recruiterId).filter((id): id is string => Boolean(id)),
      ...invitations.map((invite) => invite.recruiterId).filter((id): id is string => Boolean(id)),
    ]),
  ];
  const recruiterProfiles = recruiterIds.length
    ? await RecruiterProfile.find({ userId: { $in: recruiterIds } })
        .select('userId isVerifiedByAdmin')
        .lean<RawRecruiterVerification[]>()
    : [];
  const recruiterVerificationById = new Map(
    recruiterProfiles.map((profile) => [
      profile.userId,
      profile.isVerifiedByAdmin === true,
    ])
  );

  const candidatePublicId = doc.userId
    ? await ensureUserPublicId(doc.userId)
    : null;

  return {
    candidate: mapCandidateDoc({
      ...doc,
      publicId: candidatePublicId || undefined,
    }),
    totalCandidates,
    feedback: feedback.map((note) => ({
      id: note._id.toString(),
      candidateId: note.candidateId.toString(),
      recruiterId: note.recruiterId,
      recruiterName: note.recruiterName || 'Recruiter',
      companyName: note.companyName || 'Hiring Partner',
      isVerifiedByAdmin: note.recruiterId
        ? recruiterVerificationById.get(note.recruiterId) === true
        : false,
      comment: note.comment || '',
      createdAt: note.createdAt ? new Date(note.createdAt).toISOString() : '',
      replies: serializeReplies(note.replies, doc.isVerifiedByAdmin === true),
    })),
    invitations: invitations.map((invite) => ({
      id: invite._id.toString(),
      candidateId: invite.candidateId.toString(),
      recruiterId: invite.recruiterId,
      hiddenForCandidate: invite.hiddenForCandidate,
      recruiterName: invite.recruiterName || 'Recruiter',
      companyName: invite.companyName || 'Hiring Partner',
      isVerifiedByAdmin: invite.recruiterId
        ? recruiterVerificationById.get(invite.recruiterId) === true
        : false,
      jobRole: invite.jobRole || 'Software Engineer',
      message: invite.message || '',
      status: invite.status || 'pending',
      createdAt: invite.createdAt ? new Date(invite.createdAt).toISOString() : '',
      replies: serializeReplies(invite.replies, doc.isVerifiedByAdmin === true),
    })),
  };
}

export async function submitRecruiterFeedback(input: {
  candidateId: string;
  recruiterName: string;
  companyName: string;
  comment: string;
}) {
  const { session } = await requireRoleSession(['recruiter']);
  try {
    await connectDB();

    if (!input.comment.trim()) {
      return { success: false, error: 'Feedback comment cannot be empty.' };
    }
    const candidateProfile = await CandidateProfile.findById(input.candidateId)
      .select('userId isPublished')
      .lean<{ userId?: string; isPublished?: boolean } | null>();
    const activeCandidateUserIds = await getActiveCandidateUserIds();
    if (
      !candidateProfile ||
      candidateProfile.isPublished === false ||
      !candidateProfile.userId ||
      !activeCandidateUserIds.has(candidateProfile.userId)
    ) {
      return { success: false, error: 'Candidate is unavailable.' };
    }

    const recruiterName = session.user.name;
    const sessionCompanyName = (
      session.user as { companyName?: string }
    ).companyName?.trim();
    const companyName =
      sessionCompanyName || input.companyName.trim() || 'Hiring Partner';

    await FeedbackNote.create({
      candidateId: input.candidateId,
      recruiterId: session.user.id,
      recruiterName,
      companyName,
      comment: input.comment.trim(),
      isReadByCandidate: false,
      isReadByRecruiter: true,
    });

    await CandidateProfile.findByIdAndUpdate(input.candidateId, {
      $inc: { feedbackCount: 1 },
    });

    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/candidate');
    revalidatePath('/candidate/insights');
    revalidatePath(`/recruiter/candidates/${input.candidateId}`);
    revalidatePath('/recruiter');
    revalidatePath('/recruiter/pipeline');
    revalidatePath('/recruiter/feedback');

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to post feedback';
    return { success: false, error: message };
  }
}

export async function sendInterviewInvite(input: {
  candidateId: string;
  recruiterName: string;
  companyName: string;
  jobRole: string;
  message: string;
}) {
  const { session } = await requireRoleSession(['recruiter']);
  try {
    await connectDB();

    if (!input.jobRole.trim() || !input.message.trim()) {
      return { success: false, error: 'Job role and message are required.' };
    }
    const candidateProfile = await CandidateProfile.findById(input.candidateId)
      .select('userId isPublished')
      .lean<{ userId?: string; isPublished?: boolean } | null>();
    const activeCandidateUserIds = await getActiveCandidateUserIds();
    if (
      !candidateProfile ||
      candidateProfile.isPublished === false ||
      !candidateProfile.userId ||
      !activeCandidateUserIds.has(candidateProfile.userId)
    ) {
      return { success: false, error: 'Candidate is unavailable.' };
    }

    const recruiterName = session.user.name;
    const sessionCompanyName = (
      session.user as { companyName?: string }
    ).companyName?.trim();
    const companyName =
      sessionCompanyName || input.companyName.trim() || 'Hiring Partner';

    const invite = await InterviewInvite.create({
      candidateId: input.candidateId,
      recruiterId: session.user.id,
      recruiterName,
      companyName,
      jobRole: input.jobRole.trim(),
      message: input.message.trim(),
      status: 'pending',
      isReadByCandidate: false,
      isReadByRecruiter: true,
    });

    const candidate = await CandidateProfile.findByIdAndUpdate(
      input.candidateId,
      { $inc: { invitationsCount: 1 } },
      { returnDocument: 'after' }
    ).select('userId');
    if (candidate?.userId) {
      await createNotification({
        recipientUserId: candidate.userId,
        type: 'invite_received',
        title: 'New Interview Invitation',
        message: `${companyName} invited you to discuss ${input.jobRole.trim()}.`,
        actorCompanyName: companyName,
        linkUrl: '/candidate/invitations',
        dedupeKey: `invite_received:${invite._id.toString()}`,
      });
    }

    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/candidate');
    revalidatePath('/candidate/invitations');
    revalidatePath(`/recruiter/candidates/${input.candidateId}`);
    revalidatePath('/recruiter');
    revalidatePath('/recruiter/pipeline');
    revalidatePath('/recruiter/invitations');

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send invitation';
    return { success: false, error: message };
  }
}

export async function getRecruiterRightSidebarStats(): Promise<RecruiterRightSidebarStats> {
  await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });
  await connectDB();
  const visibleCandidateFilter = {
    userId: { $in: Array.from(await getActiveCandidateUserIds()) },
    isPublished: { $ne: false },
  };

  const [
    totalCandidates,
    activelyLookingCount,
    freshGraduatesCount,
    totalInvitesSent,
    skillAgg,
  ] = await Promise.all([
    CandidateProfile.countDocuments(visibleCandidateFilter),
    CandidateProfile.countDocuments({ ...visibleCandidateFilter, availability: 'actively_looking' }),
    CandidateProfile.countDocuments({ ...visibleCandidateFilter, isFreshGraduate: true }),
    InterviewInvite.countDocuments(),
    CandidateProfile.aggregate<{ _id: string; count: number }>([
      { $match: visibleCandidateFilter },
      { $unwind: '$skills' },
      { $group: { _id: '$skills', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
  ]);

  return {
    totalCandidates,
    activelyLookingCount,
    freshGraduatesCount,
    totalInvitesSent,
    topSkills: skillAgg.map((s) => ({ skill: s._id, count: s.count })),
  };
}

export async function getActiveRecruiterProfile(): Promise<RecruiterProfileData | null> {
  const { session, user } = await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });

  await connectDB();
  const sessionUser = session.user as { companyName?: string };
  const companyName = sessionUser.companyName?.trim() || 'Hiring Partner';
  const profile = await RecruiterProfile.findOneAndUpdate(
    { userId: session.user.id },
    {
      $setOnInsert: {
        userId: session.user.id,
        fullName: session.user.name?.trim() || 'Recruiter',
        avatarUrl: session.user.image || '',
        companyName,
      },
    },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  ).lean<RawRecruiterProfile>();

  return profile
    ? { ...serializeRecruiterProfile(profile), publicId: user.publicId }
    : null;
}

export async function getRecruiterShortlistedCandidateUserIds(): Promise<string[]> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );
  await connectDB();

  const profile = await RecruiterProfile.findOne({ userId: session.user.id })
    .select('userId shortlistedCandidates savedCandidateIds')
    .lean<RawRecruiterProfile>();
  if (!profile) return [];

  const docs = await findShortlistedCandidateDocs(profile);
  return [...new Set(docs.map((doc) => doc.userId).filter((id): id is string => Boolean(id)))];
}

export async function getRecruiterShortlistedCandidates(): Promise<ShortlistedCandidateItem[]> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );
  await connectDB();

  const profile = await RecruiterProfile.findOne({ userId: session.user.id })
    .select('userId shortlistedCandidates savedCandidateIds')
    .lean<RawRecruiterProfile>();
  if (!profile) return [];

  const candidates = await findShortlistedCandidateDocs(profile);
  if (candidates.length === 0) return [];

  const candidateUserIds = candidates
    .map((candidate) => candidate.userId)
    .filter((id): id is string => Boolean(id));
  const activePipelines = await HiringPipeline.find({
    recruiterUserId: session.user.id,
    candidateUserId: { $in: candidateUserIds },
    status: { $in: ACTIVE_PIPELINE_STATUSES },
  })
    .select('candidateUserId status updatedAt')
    .sort({ updatedAt: -1 })
    .lean<Array<{ candidateUserId: string; status: HiringPipelineStatus }>>();
  const pipelineStatusByCandidate = new Map<string, HiringPipelineStatus>();
  for (const pipeline of activePipelines) {
    if (!pipelineStatusByCandidate.has(pipeline.candidateUserId)) {
      pipelineStatusByCandidate.set(pipeline.candidateUserId, pipeline.status);
    }
  }
  const candidatesWithIds = await Promise.all(
    candidates.map(async (candidate) => ({
      candidate,
      publicId: candidate.userId
        ? await ensureUserPublicId(candidate.userId)
        : null,
    }))
  );

  const shortlistEntries = profile.shortlistedCandidates || [];
  const items = candidatesWithIds.map(({ candidate, publicId }) => {
    const candidateId = candidate._id.toString();
    const candidateUserId = candidate.userId || '';
    const activePipelineStatus = pipelineStatusByCandidate.get(candidateUserId);
    const entry = shortlistEntries.find(
      (item) =>
        item.candidateUserId === candidateUserId ||
        item.candidateUserId === candidateId
    );
    const savedAt = entry?.savedAt ? new Date(entry.savedAt) : null;
    return {
      candidateUserId,
      candidateId,
      fullName: candidate.fullName || 'Candidate',
      publicId: publicId || undefined,
      headline: candidate.headline || 'Candidate profile',
      skills: Array.isArray(candidate.skills) ? candidate.skills : [],
      isVerifiedByAdmin: candidate.isVerifiedByAdmin === true,
      note: entry?.note || '',
      savedAt: savedAt && Number.isFinite(savedAt.getTime()) ? savedAt.toISOString() : '',
      hasInvited: Boolean(activePipelineStatus),
      activePipelineStatus,
    };
  });

  return items.sort(
    (left, right) => Date.parse(right.savedAt || '1970-01-01') - Date.parse(left.savedAt || '1970-01-01')
  );
}

async function ensureRecruiterShortlistProfile(
  userId: string,
  fullName: string,
  image: string | null | undefined
): Promise<RawRecruiterProfile> {
  const profile = await RecruiterProfile.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        fullName: fullName.trim() || 'Recruiter',
        avatarUrl: image || '',
        companyName: 'Hiring Partner',
      },
    },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  ).lean<RawRecruiterProfile>();
  if (!profile) throw new Error('Could not load recruiter profile.');
  return profile;
}

export async function toggleSavedCandidate(
  candidateUserId: string
): Promise<{ saved: boolean; savedIds: string[]; error?: string }> {
  const { session } = await requireRoleSession(['recruiter']);
  try {
    if (!candidateUserId.trim()) {
      return { saved: false, savedIds: [], error: 'Candidate ID is required.' };
    }

    await connectDB();
    const activeCandidateUserIds = await getActiveCandidateUserIds();
    if (!activeCandidateUserIds.has(candidateUserId)) {
      return { saved: false, savedIds: [], error: 'Candidate is unavailable.' };
    }

    const candidate = await CandidateProfile.findOne({
      userId: candidateUserId,
      isPublished: { $ne: false },
    })
      .select('_id userId')
      .lean<RawCandidateDoc>();
    if (!candidate) {
      return { saved: false, savedIds: [], error: 'Candidate is unavailable.' };
    }

    const profile = await ensureRecruiterShortlistProfile(
      session.user.id,
      session.user.name || '',
      session.user.image
    );
    const profileCandidateId = candidate._id.toString();
    const stored = Boolean(
      (profile.shortlistedCandidates || []).some(
        (item) => item.candidateUserId === candidateUserId
      ) ||
        (profile.savedCandidateIds || []).some(
          (id) => id === candidateUserId || id === profileCandidateId
        )
    );

    if (stored) {
      await RecruiterProfile.updateOne(
        { userId: session.user.id },
        {
          $pull: {
            shortlistedCandidates: { candidateUserId },
            savedCandidateIds: { $in: [candidateUserId, profileCandidateId] },
          },
        }
      );
    } else {
      await RecruiterProfile.updateOne(
        { userId: session.user.id },
        {
          $push: {
            shortlistedCandidates: {
              candidateUserId,
              note: '',
              savedAt: new Date(),
            },
          },
        }
      );
    }

    const updatedProfile = await RecruiterProfile.findOne({ userId: session.user.id })
      .select('userId shortlistedCandidates savedCandidateIds')
      .lean<RawRecruiterProfile>();
    const docs = updatedProfile
      ? await findShortlistedCandidateDocs(updatedProfile)
      : [];
    const savedIds = [
      ...new Set(
        docs.map((doc) => doc.userId).filter((id): id is string => Boolean(id))
      ),
    ];

    revalidatePath('/');
    revalidatePath('/recruiter');
    return { saved: !stored, savedIds };
  } catch (error) {
    return {
      saved: false,
      savedIds: [],
      error: error instanceof Error ? error.message : 'Could not update shortlist.',
    };
  }
}

export async function updateShortlistNote(
  candidateUserId: string,
  note: string
): Promise<{ ok: boolean; note?: string; error?: string }> {
  const { session } = await requireRoleSession(['recruiter']);
  try {
    const trimmedNote = note.trim();
    if (trimmedNote.length > 200) {
      return { ok: false, error: 'Private notes must be 200 characters or fewer.' };
    }

    await connectDB();
    const activeCandidateUserIds = await getActiveCandidateUserIds();
    if (!activeCandidateUserIds.has(candidateUserId)) {
      return { ok: false, error: 'Candidate is unavailable.' };
    }
    const candidate = await CandidateProfile.findOne({ userId: candidateUserId })
      .select('_id userId')
      .lean<RawCandidateDoc>();
    if (!candidate) {
      return { ok: false, error: 'Candidate is unavailable.' };
    }

    const profile = await RecruiterProfile.findOne({ userId: session.user.id })
      .select('userId shortlistedCandidates savedCandidateIds')
      .lean<RawRecruiterProfile>();
    if (!profile) {
      return { ok: false, error: 'Candidate is not on your shortlist.' };
    }

    const candidateId = candidate._id.toString();
    const hasShortlistEntry = (profile.shortlistedCandidates || []).some(
      (item) => item.candidateUserId === candidateUserId
    );
    if (hasShortlistEntry) {
      await RecruiterProfile.updateOne(
        {
          userId: session.user.id,
          'shortlistedCandidates.candidateUserId': candidateUserId,
        },
        { $set: { 'shortlistedCandidates.$.note': trimmedNote } }
      );
    } else if (
      (profile.savedCandidateIds || []).some(
        (id) => id === candidateUserId || id === candidateId
      )
    ) {
      await RecruiterProfile.updateOne(
        { userId: session.user.id },
        {
          $push: {
            shortlistedCandidates: {
              candidateUserId,
              note: trimmedNote,
              savedAt: new Date(),
            },
          },
          $pull: {
            savedCandidateIds: { $in: [candidateUserId, candidateId] },
          },
        }
      );
    } else {
      return { ok: false, error: 'Candidate is not on your shortlist.' };
    }

    revalidatePath('/recruiter');
    return { ok: true, note: trimmedNote };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not save private note.',
    };
  }
}

export async function updateRecruiterProfile(
  payload: UpdateRecruiterProfileInput
): Promise<{ success: boolean; error?: string; profile?: RecruiterProfileData }> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );
  try {
    const fullName = payload.fullName.trim();
    const companyName = payload.companyName.trim();
    const companyWebsite = (payload.companyWebsite || '').trim();
    if (
      (payload.avatarUrl !== undefined && typeof payload.avatarUrl !== 'string') ||
      (payload.companyLogoUrl !== undefined && typeof payload.companyLogoUrl !== 'string')
    ) {
      return { success: false, error: 'Profile images must be valid image values.' };
    }
    const avatarUrl = payload.avatarUrl?.trim() || '';
    const companyLogoUrl = payload.companyLogoUrl?.trim() || '';
    if (!fullName || !companyName) {
      return { success: false, error: 'Full name and company name are required.' };
    }
    const avatarValidation = isValidRecruiterImage(avatarUrl);
    if (!avatarValidation.valid) {
      return {
        success: false,
        error: avatarValidation.tooLarge
          ? 'Profile photo must be 100 KB or smaller.'
          : 'Profile photo must be a supported image or an HTTP/HTTPS image URL.',
      };
    }
    const logoValidation = isValidRecruiterImage(companyLogoUrl);
    if (!logoValidation.valid) {
      return {
        success: false,
        error: logoValidation.tooLarge
          ? 'Company logo must be 100 KB or smaller.'
          : 'Company logo must be a supported image or an HTTP/HTTPS image URL.',
      };
    }
    if (companyWebsite) {
      try {
        const websiteUrl = new URL(companyWebsite);
        if (websiteUrl.protocol !== 'http:' && websiteUrl.protocol !== 'https:') {
          return { success: false, error: 'Company website must use HTTP or HTTPS.' };
        }
      } catch {
        return { success: false, error: 'Enter a valid company website URL.' };
      }
    }

    await connectDB();
    const profile = await RecruiterProfile.findOneAndUpdate(
      { userId: session.user.id },
      {
        $setOnInsert: { userId: session.user.id },
        $set: {
          fullName,
          avatarUrl,
          companyLogoUrl,
          companyName,
          companyWebsite,
          jobTitle: payload.jobTitle.trim() || 'Technical Recruiter',
          location: payload.location.trim() || 'Kyoto, Japan',
          bio: (payload.bio || '').trim(),
          hiringFocus: [...new Set(payload.hiringFocus.map((item) => item.trim()).filter(Boolean))],
        },
      },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean<RawRecruiterProfile>();

    if (!profile) {
      return { success: false, error: 'Failed to save recruiter profile.' };
    }

    await auth.api.updateUser({
      headers: await headers(),
      body: {
        name: fullName,
        image: avatarUrl,
        companyName,
      },
    });
    scheduleNewsProfileSnapshotSync(session.user.id, fullName, avatarUrl);

    revalidatePath('/', 'layout');
    revalidatePath('/news');
    revalidatePath('/recruiter/profile');
    revalidatePath('/candidate');
    revalidatePath('/candidate/invitations');
    revalidatePath('/recruiter/candidates/[id]', 'page');
    return { success: true, profile: serializeRecruiterProfile(profile) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save recruiter profile.';
    return { success: false, error: message };
  }
}

export async function getRecruiterOverviewStats(): Promise<RecruiterOverviewStats | null> {
  const { session } = await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });

  await connectDB();
  const recruiterId = session.user.id;
  const [
    totalInvitesSent,
    pendingReplies,
    acceptedInterviews,
    totalFeedbackNotesGiven,
  ] = await Promise.all([
    InterviewInvite.countDocuments({ recruiterId }),
    InterviewInvite.countDocuments({ recruiterId, status: 'pending' }),
    InterviewInvite.countDocuments({ recruiterId, status: 'accepted' }),
    FeedbackNote.countDocuments({ recruiterId }),
  ]);

  return {
    totalInvitesSent,
    pendingReplies,
    acceptedInterviews,
    totalFeedbackNotesGiven,
  };
}

export async function getRecruiterCommunications(): Promise<RecruiterCommunications | null> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );

  await connectDB();
  const ownerFilter = {
    $or: [
      { recruiterId: session.user.id },
      { recruiterName: session.user.name },
    ],
  };
  const [feedback, invitations] = await Promise.all([
    FeedbackNote.find(ownerFilter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean<RawFeedbackDoc[]>(),
    InterviewInvite.find(ownerFilter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean<RawInviteDoc[]>(),
  ]);
  const candidateIds = [
    ...new Set([
      ...feedback.map((item) => item.candidateId.toString()),
      ...invitations.map((item) => item.candidateId.toString()),
    ]),
  ];
  const activeCandidateUserIds = await getActiveCandidateUserIds();
  const candidates = await CandidateProfile.find({
    _id: { $in: candidateIds },
    userId: { $in: Array.from(activeCandidateUserIds) },
  })
    .select('_id fullName avatarUrl headline isVerifiedByAdmin education workHistory')
    .lean<RawCandidateSummary[]>();
  const candidateVerificationById = new Map(
    candidates.map((candidate) => [
      candidate._id.toString(),
      candidate.isVerifiedByAdmin === true,
    ])
  );
  const candidatesById = new Map(
    candidates.map((candidate) => [
      candidate._id.toString(),
      {
        id: candidate._id.toString(),
        fullName: candidate.fullName || 'Candidate',
        avatarUrl: candidate.avatarUrl || '',
        headline: candidate.headline || 'Candidate profile',
        isVerifiedByAdmin: candidate.isVerifiedByAdmin === true,
        latestEducation: formatLatestEducation(candidate.education),
        workHistory: (candidate.workHistory || []).map((work, index) => ({
          id: `work-${index}`,
          jobTitle: work.jobTitle || '',
          company: work.company || work.companyName || '',
          companyWebsite: work.companyWebsite || '',
          location: work.location || '',
          startDate: work.startDate || '',
          endDate: work.endDate || '',
          isCurrent: Boolean(work.isCurrent),
          description: work.description || '',
        })),
      },
    ])
  );
  const getCandidate = (candidateId: string) =>
    candidatesById.get(candidateId) || {
      id: candidateId,
      fullName: 'Candidate profile unavailable',
      avatarUrl: '',
      headline: '',
      isVerifiedByAdmin: false,
      latestEducation: null,
      workHistory: [],
    };

  return {
    feedback: feedback.map((item) => {
      const candidateId = item.candidateId.toString();
      return {
        id: item._id.toString(),
        candidateId,
        recruiterId: item.recruiterId,
        recruiterName: item.recruiterName || session.user.name || 'Recruiter',
        companyName: item.companyName || 'Hiring Partner',
        comment: item.comment || '',
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
        replies: serializeReplies(
          item.replies,
          candidateVerificationById.get(candidateId) === true
        ),
        candidate: getCandidate(candidateId),
      };
    }),
    invitations: invitations.map((item) => {
      const candidateId = item.candidateId.toString();
      return {
        id: item._id.toString(),
        candidateId,
        recruiterId: item.recruiterId,
        hiddenForCandidate: item.hiddenForCandidate,
        recruiterName: item.recruiterName || session.user.name || 'Recruiter',
        companyName: item.companyName || 'Hiring Partner',
        jobRole: item.jobRole || 'Software Engineer',
        message: item.message || '',
        status: item.status || 'pending',
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
        replies: serializeReplies(
          item.replies,
          candidateVerificationById.get(candidateId) === true
        ),
        candidate: getCandidate(candidateId),
      };
    }),
  };
}

export async function getRecruiterLeftSidebarCounts(): Promise<RecruiterLeftSidebarCounts> {
  const { session } = await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });

  await connectDB();
  const ownerFilter = {
    $or: [
      { recruiterId: session.user.id },
      { recruiterName: session.user.name },
    ],
  };
  const [feedbackRepliesCount, actionablePipelineCount] = await Promise.all([
    FeedbackNote.countDocuments({
      ...ownerFilter,
      isReadByRecruiter: { $ne: true },
    }),
    HiringPipeline.countDocuments({
      recruiterUserId: session.user.id,
      status: { $in: RECRUITER_ACTIONABLE_PIPELINE_STATUSES },
    }),
  ]);
  return { feedbackRepliesCount, actionablePipelineCount };
}

export async function markRecruiterFeedbackRead(): Promise<{
  success: boolean;
  error?: string;
}> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );
  try {
    await connectDB();
    const ownerFilter = {
      $or: [
        { recruiterId: session.user.id },
        { recruiterName: session.user.name },
      ],
    };
    await FeedbackNote.updateMany(
      { ...ownerFilter, isReadByRecruiter: { $ne: true } },
      { $set: { isReadByRecruiter: true } }
    );
    revalidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to mark feedback as read.';
    return { success: false, error: message };
  }
}

export async function markRecruiterInvitationsRead(): Promise<{
  success: boolean;
  error?: string;
}> {
  const { session } = await requireRoleSession(['recruiter']);
  try {
    await connectDB();
    const ownerFilter = {
      $or: [
        { recruiterId: session.user.id },
        { recruiterName: session.user.name },
      ],
    };
    await InterviewInvite.updateMany(
      { ...ownerFilter, isReadByRecruiter: { $ne: true } },
      { $set: { isReadByRecruiter: true } }
    );
    revalidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to mark invitations as read.';
    return { success: false, error: message };
  }
}

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

async function canReplyToCommunication(
  session: AuthSession,
  role: CommunicationSenderRole,
  candidateId: string,
  recruiterId?: string,
  recruiterName?: string
): Promise<boolean> {
  if (role === 'admin') {
    return true;
  }

  if (role === 'recruiter') {
    return (
      recruiterId === session.user.id ||
      (!recruiterId && recruiterName === session.user.name)
    );
  }

  return Boolean(
    await CandidateProfile.exists({
      _id: candidateId,
      userId: session.user.id,
    })
  );
}

async function getReplySession(): Promise<{
  session: AuthSession;
  role: CommunicationSenderRole;
}> {
  const { session, user } = await requireRoleSession(['candidate', 'recruiter', 'admin']);
  const role = user.role;
  return { session, role };
}

async function getCommunicationDeleteSession(): Promise<{
  session: AuthSession;
  role: CommunicationSenderRole;
}> {
  const { session, user } = await requireRoleSession(['candidate', 'recruiter', 'admin']);
  const role = user.role;
  return { session, role };
}

function revalidateCommunicationPaths(candidateId?: string): void {
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/candidate');
  revalidatePath('/candidate/profile');
  revalidatePath('/candidate/insights');
  revalidatePath('/candidate/invitations');
  revalidatePath('/recruiter');
  revalidatePath('/recruiter/profile');
  revalidatePath('/recruiter/pipeline');
  revalidatePath('/recruiter/feedback');
  revalidatePath('/recruiter/invitations');
  if (candidateId) {
    revalidatePath(`/recruiter/candidates/${candidateId}`);
  }
}

export async function deleteFeedbackNote(
  feedbackId: string
): Promise<{ success: boolean; error?: string }> {
  const deleteSession = await getCommunicationDeleteSession();
  try {
    await connectDB();
    const note = await FeedbackNote.findById(feedbackId)
      .select('candidateId recruiterId recruiterName')
      .lean<DeletableFeedbackDoc>();
    if (!note) {
      return { success: false, error: 'Feedback note not found.' };
    }

    const candidateId = note.candidateId.toString();
    const { session, role } = deleteSession;
    const isRecruiterOwner =
      role === 'recruiter' &&
      (note.recruiterId === session.user.id ||
        note.recruiterName === session.user.name);
    const isCandidateOwner =
      role === 'candidate' &&
      Boolean(
        await CandidateProfile.exists({
          _id: candidateId,
          userId: session.user.id,
        })
      );
    if (role !== 'admin' && !isRecruiterOwner && !isCandidateOwner) {
      return { success: false, error: 'You are not authorized to delete this feedback note.' };
    }

    const deleted = await FeedbackNote.findByIdAndDelete(feedbackId);
    if (!deleted) {
      return { success: false, error: 'Feedback note not found.' };
    }
    await CandidateProfile.updateOne(
      { _id: candidateId, feedbackCount: { $gt: 0 } },
      { $inc: { feedbackCount: -1 } }
    );
    revalidateCommunicationPaths(candidateId);
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete feedback note.';
    return { success: false, error: message };
  }
}

export async function deleteInterviewInvite(
  inviteId: string
): Promise<{ success: boolean; error?: string }> {
  const deleteSession = await getCommunicationDeleteSession();
  try {
    await connectDB();
    const invite = await InterviewInvite.findById(inviteId)
      .select('candidateId recruiterId recruiterName hiddenForCandidate')
      .lean<DeletableInviteDoc>();
    if (!invite) {
      return { success: false, error: 'Interview invitation not found.' };
    }

    const candidateId = invite.candidateId.toString();
    const { session, role } = deleteSession;
    if (role === 'candidate') {
      const ownsCandidateProfile = await CandidateProfile.exists({
        _id: candidateId,
        userId: session.user.id,
      });
      if (!ownsCandidateProfile) {
        return { success: false, error: 'You are not authorized to archive this invitation.' };
      }

      const hidden = await InterviewInvite.findByIdAndUpdate(
        inviteId,
        { $set: { hiddenForCandidate: true } },
        { returnDocument: 'after' }
      );
      if (!hidden) {
        return { success: false, error: 'Interview invitation not found.' };
      }
      revalidateCommunicationPaths(candidateId);
      return { success: true };
    }

    const isRecruiterOwner =
      role === 'recruiter' &&
      (invite.recruiterId === session.user.id ||
        invite.recruiterName === session.user.name);
    if (role !== 'admin' && !isRecruiterOwner) {
      return { success: false, error: 'You are not authorized to delete this invitation.' };
    }

    const deleted = await InterviewInvite.findByIdAndDelete(inviteId);
    if (!deleted) {
      return { success: false, error: 'Interview invitation not found.' };
    }
    await CandidateProfile.updateOne(
      { _id: candidateId, invitationsCount: { $gt: 0 } },
      { $inc: { invitationsCount: -1 } }
    );
    revalidateCommunicationPaths(candidateId);
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete interview invitation.';
    return { success: false, error: message };
  }
}

export async function deleteFeedbackReply(
  feedbackId: string,
  replyId: string
): Promise<{ success: boolean; error?: string }> {
  const deleteSession = await getCommunicationDeleteSession();
  try {
    await connectDB();
    const note = await FeedbackNote.findById(feedbackId)
      .select('candidateId replies')
      .lean<DeletableFeedbackDoc>();
    if (!note) {
      return { success: false, error: 'Feedback note not found.' };
    }
    const reply = note.replies?.find((item) => item._id.toString() === replyId);
    if (!reply) {
      return { success: false, error: 'Feedback reply not found.' };
    }
    const { session, role } = deleteSession;
    if (
      role !== 'admin' &&
      (reply.senderRole !== role || reply.senderName !== session.user.name)
    ) {
      return { success: false, error: 'You are not authorized to delete this reply.' };
    }

    const result = await FeedbackNote.updateOne(
      { _id: feedbackId },
      { $pull: { replies: { _id: replyId } } }
    );
    if (result.modifiedCount === 0) {
      return { success: false, error: 'Feedback reply no longer exists.' };
    }
    revalidateCommunicationPaths(note.candidateId.toString());
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete feedback reply.';
    return { success: false, error: message };
  }
}

export async function deleteInviteReply(
  inviteId: string,
  replyId: string
): Promise<{ success: boolean; error?: string }> {
  const deleteSession = await getCommunicationDeleteSession();
  try {
    await connectDB();
    const invite = await InterviewInvite.findById(inviteId)
      .select('candidateId replies')
      .lean<DeletableInviteDoc>();
    if (!invite) {
      return { success: false, error: 'Interview invitation not found.' };
    }
    const reply = invite.replies?.find((item) => item._id.toString() === replyId);
    if (!reply) {
      return { success: false, error: 'Invitation reply not found.' };
    }
    const { session, role } = deleteSession;
    if (
      role !== 'admin' &&
      (reply.senderRole !== role || reply.senderName !== session.user.name)
    ) {
      return { success: false, error: 'You are not authorized to delete this reply.' };
    }

    const result = await InterviewInvite.updateOne(
      { _id: inviteId },
      { $pull: { replies: { _id: replyId } } }
    );
    if (result.modifiedCount === 0) {
      return { success: false, error: 'Invitation reply no longer exists.' };
    }
    revalidateCommunicationPaths(invite.candidateId.toString());
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete invitation reply.';
    return { success: false, error: message };
  }
}

export async function replyToFeedbackNote(
  feedbackId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  const replySession = await getReplySession();
  try {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      return { success: false, error: 'Reply cannot be empty.' };
    }

    await connectDB();
    const note = await FeedbackNote.findById(feedbackId)
      .select('candidateId recruiterId recruiterName')
      .lean<{
        candidateId: { toString(): string };
        recruiterId?: string;
        recruiterName?: string;
      }>();
    if (!note) {
      return { success: false, error: 'Feedback note not found.' };
    }
    if (
      !(await canReplyToCommunication(
        replySession.session,
        replySession.role,
        note.candidateId.toString(),
        note.recruiterId,
        note.recruiterName
      ))
    ) {
      return { success: false, error: 'You are not authorized to reply to this feedback note.' };
    }

    const updated = await FeedbackNote.findByIdAndUpdate(
      feedbackId,
      {
        $set:
          replySession.role === 'candidate'
            ? { isReadByRecruiter: false }
            : { isReadByCandidate: false },
        $push: {
          replies: {
            senderRole: replySession.role,
            senderName: replySession.session.user.name || 'User',
            message: trimmedMessage,
            createdAt: new Date(),
          },
        },
      },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return { success: false, error: 'Feedback note not found.' };
    }
    const candidateProfile = await CandidateProfile.findById(note.candidateId)
      .select('userId')
      .lean<{ userId?: string } | null>();
    const recipientUserId =
      replySession.role === 'candidate'
        ? note.recruiterId
        : candidateProfile?.userId;
    if (recipientUserId && recipientUserId !== replySession.session.user.id) {
      await createNotification({
        recipientUserId,
        type: 'hiring_update',
        title: 'New feedback reply',
        message: `${replySession.session.user.name || 'A user'} replied to your feedback.`,
        linkUrl:
          replySession.role === 'candidate'
            ? '/recruiter/feedback'
            : '/candidate',
        actorCompanyName: replySession.session.user.name || '',
      });
    }
    revalidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send reply.';
    return { success: false, error: message };
  }
}

export async function replyToInterviewInvite(
  inviteId: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  const replySession = await getReplySession();
  try {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      return { success: false, error: 'Reply cannot be empty.' };
    }

    await connectDB();
    const invite = await InterviewInvite.findById(inviteId)
      .select('candidateId recruiterId recruiterName')
      .lean<{
        candidateId: { toString(): string };
        recruiterId?: string;
        recruiterName?: string;
      }>();
    if (!invite) {
      return { success: false, error: 'Interview invitation not found.' };
    }
    if (
      !(await canReplyToCommunication(
        replySession.session,
        replySession.role,
        invite.candidateId.toString(),
        invite.recruiterId,
        invite.recruiterName
      ))
    ) {
      return { success: false, error: 'You are not authorized to reply to this invitation.' };
    }

    const updated = await InterviewInvite.findByIdAndUpdate(
      inviteId,
      {
        $set:
          replySession.role === 'candidate'
            ? { isReadByRecruiter: false }
            : { isReadByCandidate: false },
        $push: {
          replies: {
            senderRole: replySession.role,
            senderName: replySession.session.user.name || 'User',
            message: trimmedMessage,
            createdAt: new Date(),
          },
        },
      },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return { success: false, error: 'Interview invitation not found.' };
    }
    revalidateCommunicationPaths();
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send reply.';
    return { success: false, error: message };
  }
}