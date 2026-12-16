'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import type {
  CandidateProfileData,
  CommunicationReply,
  CommunicationSenderRole,
  RecruiterCommunications,
  RecruiterProfileData,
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
  pipelineCount: number;
  feedbackRepliesCount: number;
  interviewRepliesCount: number;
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
  companyName: string;
  companyWebsite?: string;
  jobTitle: string;
  location: string;
  bio?: string;
  hiringFocus: string[];
}

interface RawEducation {
  degree?: string;
  fieldOfStudy?: string;
  institution?: string;
  graduationYear?: number;
}

interface RawWorkHistory {
  jobTitle?: string;
  company?: string;
  companyName?: string;
  employmentType?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
}

interface RawCandidateDoc {
  _id: { toString(): string };
  fullName?: string;
  avatarUrl?: string;
  headline?: string;
  bio?: string;
  skills?: string[];
  experienceYears?: number;
  location?: string;
  availability?: CandidateProfileData['availability'];
  education?: RawEducation[];
  workHistory?: RawWorkHistory[];
  isFreshGraduate?: boolean;
  profileViewsCount?: number;
  feedbackCount?: number;
  invitationsCount?: number;
}

interface RawFeedbackDoc {
  _id: { toString(): string };
  candidateId: { toString(): string };
  recruiterId?: string;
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
  companyName: string;
  companyWebsite?: string;
  jobTitle?: string;
  location?: string;
  bio?: string;
  hiringFocus?: string[];
}

interface RawCandidateSummary {
  _id: { toString(): string };
  fullName?: string;
  avatarUrl?: string;
  headline?: string;
}

function serializeReplies(replies: RawReplyDoc[] | undefined): CommunicationReply[] {
  return (replies || [])
    .map((reply) => ({
      id: reply._id.toString(),
      senderRole: reply.senderRole,
      senderName: reply.senderName,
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
    avatarUrl: profile.avatarUrl || '',
    companyName: profile.companyName,
    companyWebsite: profile.companyWebsite || '',
    jobTitle: profile.jobTitle || 'Technical Recruiter',
    location: profile.location || 'Kyoto, Japan',
    bio: profile.bio || '',
    hiringFocus: profile.hiringFocus || [],
  };
}

function mapCandidateDoc(doc: RawCandidateDoc): CandidateProfileData {
  return {
    id: doc._id.toString(),
    fullName: doc.fullName || 'Unnamed Candidate',
    avatarUrl: doc.avatarUrl || '',
    headline: doc.headline || 'Software Developer',
    bio: doc.bio || '',
    skills: Array.isArray(doc.skills) ? doc.skills : [],
    experienceYears: typeof doc.experienceYears === 'number' ? doc.experienceYears : 0,
    location: doc.location || 'Kyoto, Japan',
    availability: doc.availability || 'actively_looking',
    education: (doc.education || []).map((edu, idx) => ({
      id: `edu-${idx}`,
      degree: edu.degree || '',
      fieldOfStudy: edu.fieldOfStudy || '',
      institution: edu.institution || '',
      graduationYear: edu.graduationYear || new Date().getFullYear(),
    })),
    workHistory: (doc.workHistory || []).map((work, idx) => ({
      id: `work-${idx}`,
      jobTitle: work.jobTitle || '',
      company: work.company || work.companyName || '',
      employmentType: work.employmentType || 'Full-time',
      location: work.location || '',
      startDate: work.startDate || '',
      endDate: work.endDate || '',
      isCurrent: Boolean(work.isCurrent),
      description: work.description || '',
    })),
    isFreshGraduate: Boolean(doc.isFreshGraduate),
    profileViewsCount: doc.profileViewsCount || 0,
    feedbackCount: doc.feedbackCount || 0,
    invitationsCount: doc.invitationsCount || 0,
  };
}

export async function getFilteredCandidates(
  filters?: CandidateFilterParams
): Promise<CandidateProfileData[]> {
  await connectDB();

  const mongoQuery: Record<string, unknown> = { isPublished: { $ne: false } };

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

  return docs.map(mapCandidateDoc);
}

export async function getCandidateById(candidateId: string, incrementView = false) {
  await connectDB();

  const doc = incrementView
    ? await CandidateProfile.findOneAndUpdate(
        { _id: candidateId, isPublished: { $ne: false } },
        { $inc: { profileViewsCount: 1 } },
        { new: true }
      ).lean<RawCandidateDoc>()
    : await CandidateProfile.findOne({
        _id: candidateId,
        isPublished: { $ne: false },
      }).lean<RawCandidateDoc>();

  if (!doc) return null;

  const [feedback, invitations, totalCandidates] = await Promise.all([
    FeedbackNote.find({ candidateId, isFlagged: false })
      .sort({ createdAt: -1 })
      .lean<RawFeedbackDoc[]>(),
    InterviewInvite.find({ candidateId })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean<RawInviteDoc[]>(),
    CandidateProfile.countDocuments(),
  ]);

  return {
    candidate: mapCandidateDoc(doc),
    totalCandidates,
    feedback: feedback.map((note) => ({
      id: note._id.toString(),
      candidateId: note.candidateId.toString(),
      recruiterId: note.recruiterId,
      recruiterName: note.recruiterName || 'Recruiter',
      companyName: note.companyName || 'Hiring Partner',
      comment: note.comment || '',
      createdAt: note.createdAt ? new Date(note.createdAt).toISOString() : '',
      replies: serializeReplies(note.replies),
    })),
    invitations: invitations.map((invite) => ({
      id: invite._id.toString(),
      candidateId: invite.candidateId.toString(),
      recruiterId: invite.recruiterId,
      hiddenForCandidate: invite.hiddenForCandidate,
      recruiterName: invite.recruiterName || 'Recruiter',
      companyName: invite.companyName || 'Hiring Partner',
      jobRole: invite.jobRole || 'Software Engineer',
      message: invite.message || '',
      status: invite.status || 'pending',
      createdAt: invite.createdAt ? new Date(invite.createdAt).toISOString() : '',
      replies: serializeReplies(invite.replies),
    })),
  };
}

export async function submitRecruiterFeedback(input: {
  candidateId: string;
  recruiterName: string;
  companyName: string;
  comment: string;
}) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session || (role !== 'recruiter' && role !== 'admin')) {
      return {
        success: false,
        error: 'Only signed-in recruiters can send invitations or feedback.',
      };
    }

    await connectDB();

    if (!input.comment.trim()) {
      return { success: false, error: 'Feedback comment cannot be empty.' };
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
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session || (role !== 'recruiter' && role !== 'admin')) {
      return {
        success: false,
        error: 'Only signed-in recruiters can send invitations or feedback.',
      };
    }

    await connectDB();

    if (!input.jobRole.trim() || !input.message.trim()) {
      return { success: false, error: 'Job role and message are required.' };
    }

    const recruiterName = session.user.name;
    const sessionCompanyName = (
      session.user as { companyName?: string }
    ).companyName?.trim();
    const companyName =
      sessionCompanyName || input.companyName.trim() || 'Hiring Partner';

    await InterviewInvite.create({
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

    await CandidateProfile.findByIdAndUpdate(input.candidateId, {
      $inc: { invitationsCount: 1 },
    });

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
  await connectDB();

  const [
    totalCandidates,
    activelyLookingCount,
    freshGraduatesCount,
    totalInvitesSent,
    skillAgg,
  ] = await Promise.all([
    CandidateProfile.countDocuments(),
    CandidateProfile.countDocuments({ availability: 'actively_looking' }),
    CandidateProfile.countDocuments({ isFreshGraduate: true }),
    InterviewInvite.countDocuments(),
    CandidateProfile.aggregate<{ _id: string; count: number }>([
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
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== 'recruiter' && role !== 'admin')) {
    return null;
  }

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
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean<RawRecruiterProfile>();

  return profile ? serializeRecruiterProfile(profile) : null;
}

export async function updateRecruiterProfile(
  payload: UpdateRecruiterProfileInput
): Promise<{ success: boolean; error?: string; profile?: RecruiterProfileData }> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session || (role !== 'recruiter' && role !== 'admin')) {
      return { success: false, error: 'Only recruiters can update a recruiter profile.' };
    }

    const fullName = payload.fullName.trim();
    const companyName = payload.companyName.trim();
    const companyWebsite = (payload.companyWebsite || '').trim();
    if (!fullName || !companyName) {
      return { success: false, error: 'Full name and company name are required.' };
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
          avatarUrl: payload.avatarUrl ?? '',
          companyName,
          companyWebsite,
          jobTitle: payload.jobTitle.trim() || 'Technical Recruiter',
          location: payload.location.trim() || 'Kyoto, Japan',
          bio: (payload.bio || '').trim(),
          hiringFocus: [...new Set(payload.hiringFocus.map((item) => item.trim()).filter(Boolean))],
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean<RawRecruiterProfile>();

    if (!profile) {
      return { success: false, error: 'Failed to save recruiter profile.' };
    }

    await auth.api.updateUser({
      headers: await headers(),
      body: {
        name: fullName,
        image: payload.avatarUrl ?? '',
        companyName,
      },
    });

    revalidatePath('/', 'layout');
    revalidatePath('/recruiter/profile');
    return { success: true, profile: serializeRecruiterProfile(profile) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save recruiter profile.';
    return { success: false, error: message };
  }
}

export async function getRecruiterOverviewStats(): Promise<RecruiterOverviewStats | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== 'recruiter' && role !== 'admin')) {
    return null;
  }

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
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== 'recruiter' && role !== 'admin')) {
    return null;
  }

  await connectDB();
  const ownerFilter =
    (session.user as { role?: string }).role === 'admin'
      ? {}
      : {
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
  const candidates = await CandidateProfile.find({ _id: { $in: candidateIds } })
    .select('_id fullName avatarUrl headline')
    .lean<RawCandidateSummary[]>();
  const candidatesById = new Map(
    candidates.map((candidate) => [
      candidate._id.toString(),
      {
        id: candidate._id.toString(),
        fullName: candidate.fullName || 'Candidate',
        avatarUrl: candidate.avatarUrl || '',
        headline: candidate.headline || 'Candidate profile',
      },
    ])
  );
  const getCandidate = (candidateId: string) =>
    candidatesById.get(candidateId) || {
      id: candidateId,
      fullName: 'Candidate profile unavailable',
      avatarUrl: '',
      headline: '',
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
        replies: serializeReplies(item.replies),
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
        replies: serializeReplies(item.replies),
        candidate: getCandidate(candidateId),
      };
    }),
  };
}

export async function getRecruiterLeftSidebarCounts(): Promise<RecruiterLeftSidebarCounts> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== 'recruiter' && role !== 'admin')) {
    return { pipelineCount: 0, feedbackRepliesCount: 0, interviewRepliesCount: 0 };
  }

  await connectDB();
  const ownerFilter =
    role === 'admin'
      ? {}
      : {
          $or: [
            { recruiterId: session.user.id },
            { recruiterName: session.user.name },
          ],
        };
  const [feedback, invitations, feedbackRepliesCount, interviewRepliesCount] =
    await Promise.all([
      FeedbackNote.find(ownerFilter)
        .select('candidateId')
        .lean<Array<{ candidateId: { toString(): string } }>>(),
      InterviewInvite.find(ownerFilter)
        .select('candidateId')
        .lean<Array<{ candidateId: { toString(): string } }>>(),
      FeedbackNote.countDocuments({
        ...ownerFilter,
        isReadByRecruiter: { $ne: true },
      }),
      InterviewInvite.countDocuments({
        ...ownerFilter,
        isReadByRecruiter: { $ne: true },
      }),
  ]);
  const candidateIds = [
    ...new Set([
      ...feedback.map((item) => item.candidateId.toString()),
      ...invitations.map((item) => item.candidateId.toString()),
    ]),
  ];
  const pipelineCount = await CandidateProfile.countDocuments({
    _id: { $in: candidateIds },
  });
  return { pipelineCount, feedbackRepliesCount, interviewRepliesCount };
}

export async function markRecruiterFeedbackRead(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session?.user?.id || (role !== 'recruiter' && role !== 'admin')) {
      return { success: false, error: 'Only signed-in recruiters can mark feedback as read.' };
    }

    await connectDB();
    const ownerFilter =
      role === 'admin'
        ? {}
        : {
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
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (!session?.user?.id || (role !== 'recruiter' && role !== 'admin')) {
      return { success: false, error: 'Only signed-in recruiters can mark invitations as read.' };
    }

    await connectDB();
    const ownerFilter =
      role === 'admin'
        ? {}
        : {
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
} | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    return null;
  }

  const storedRole = (session.user as { role?: string }).role;
  const role: CommunicationSenderRole =
    storedRole === 'recruiter'
      ? 'recruiter'
      : storedRole === 'admin'
        ? 'admin'
        : 'candidate';
  return { session, role };
}

async function getCommunicationDeleteSession(): Promise<{
  session: AuthSession;
  role: CommunicationSenderRole;
} | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    return null;
  }

  const role = (session.user as { role?: string }).role;
  if (role !== 'candidate' && role !== 'recruiter' && role !== 'admin') {
    return null;
  }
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
  try {
    const deleteSession = await getCommunicationDeleteSession();
    if (!deleteSession) {
      return { success: false, error: 'You must be signed in to delete feedback.' };
    }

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
  try {
    const deleteSession = await getCommunicationDeleteSession();
    if (!deleteSession) {
      return { success: false, error: 'You must be signed in to delete invitations.' };
    }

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
        { new: true }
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
  try {
    const deleteSession = await getCommunicationDeleteSession();
    if (!deleteSession) {
      return { success: false, error: 'You must be signed in to delete replies.' };
    }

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
  try {
    const deleteSession = await getCommunicationDeleteSession();
    if (!deleteSession) {
      return { success: false, error: 'You must be signed in to delete replies.' };
    }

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
  try {
    const replySession = await getReplySession();
    if (!replySession) {
      return { success: false, error: 'You must be signed in to reply.' };
    }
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
      { new: true }
    );
    if (!updated) {
      return { success: false, error: 'Feedback note not found.' };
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
  try {
    const replySession = await getReplySession();
    if (!replySession) {
      return { success: false, error: 'You must be signed in to reply.' };
    }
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
      { new: true }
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