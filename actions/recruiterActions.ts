'use server';

import { revalidatePath } from 'next/cache';
import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';
import { CandidateProfileData } from '@/types';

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
  recruiterName?: string;
  companyName?: string;
  comment?: string;
  createdAt?: Date | string;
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

  const mongoQuery: Record<string, unknown> = {};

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
    ? await CandidateProfile.findByIdAndUpdate(
        candidateId,
        { $inc: { profileViewsCount: 1 } },
        { new: true }
      ).lean<RawCandidateDoc>()
    : await CandidateProfile.findById(candidateId).lean<RawCandidateDoc>();

  if (!doc) return null;

  const [feedback, totalCandidates] = await Promise.all([
    FeedbackNote.find({ candidateId, isFlagged: false })
      .sort({ createdAt: -1 })
      .lean<RawFeedbackDoc[]>(),
    CandidateProfile.countDocuments(),
  ]);

  return {
    candidate: mapCandidateDoc(doc),
    totalCandidates,
    feedback: feedback.map((note) => ({
      id: note._id.toString(),
      candidateId: note.candidateId.toString(),
      recruiterName: note.recruiterName || 'Recruiter',
      companyName: note.companyName || 'Hiring Partner',
      comment: note.comment || '',
      createdAt: note.createdAt ? new Date(note.createdAt).toISOString().split('T')[0] : '',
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
    await connectDB();

    if (!input.comment.trim()) {
      return { success: false, error: 'Feedback comment cannot be empty.' };
    }

    await FeedbackNote.create({
      candidateId: input.candidateId,
      recruiterName: input.recruiterName.trim() || 'Recruiter',
      companyName: input.companyName.trim() || 'Hiring Partner',
      comment: input.comment.trim(),
    });

    await CandidateProfile.findByIdAndUpdate(input.candidateId, {
      $inc: { feedbackCount: 1 },
    });

    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/candidate');
    revalidatePath('/candidate/insights');
    revalidatePath(`/recruiter/candidates/${input.candidateId}`);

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
    await connectDB();

    if (!input.jobRole.trim() || !input.message.trim()) {
      return { success: false, error: 'Job role and message are required.' };
    }

    await InterviewInvite.create({
      candidateId: input.candidateId,
      recruiterName: input.recruiterName.trim() || 'Recruiter',
      companyName: input.companyName.trim() || 'Hiring Partner',
      jobRole: input.jobRole.trim(),
      message: input.message.trim(),
      status: 'pending',
    });

    await CandidateProfile.findByIdAndUpdate(input.candidateId, {
      $inc: { invitationsCount: 1 },
    });

    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/candidate');
    revalidatePath('/candidate/invitations');
    revalidatePath(`/recruiter/candidates/${input.candidateId}`);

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