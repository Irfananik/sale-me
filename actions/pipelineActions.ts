'use server';

import { randomUUID } from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { revalidatePath } from 'next/cache';
import { Assessment } from '@/models/Assessment';
import { CandidateProfile } from '@/models/CandidateProfile';
import { HiringPipeline, type IInterviewHistoryRound } from '@/models/HiringPipeline';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { ensureUserPublicId } from '@/lib/publicId';
import { ACTIVE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';
import { calculateAssessmentScore } from '@/lib/assessmentScoring';
import type {
  AssessmentAnswerResult,
  AssessmentResultItem,
  AssessmentSlotItem,
  CareerFunnelData,
  HiringFunnelData,
  HiringPipelineAuditItem,
  HiringPipelineItem,
  HiringPipelineStatus,
  HiringTrack,
  InterviewDetailsItem,
  PipelineAssessmentQuestion,
  SelectedAssessmentSlot,
  UserRole,
} from '@/types';

interface PipelineSnapshot {
  _id: Types.ObjectId;
  recruiterUserId: string;
  candidateUserId: string;
  companyName: string;
  roleTitle: string;
  track: HiringTrack;
  assessmentId: string | null;
  status: HiringPipelineStatus;
  currentRound?: number;
  interviewHistory?: IInterviewHistoryRound[];
  proposedSlots: Array<{
    slotId: string;
    startAt: Date;
    endAt: Date;
    isBooked: boolean;
  }>;
  selectedSlot: {
    slotId: string;
    startAt: Date;
    endAt: Date;
  } | null;
  assessmentAttempt: {
    startedAt: Date | null;
    expiresAt: Date | null;
    submittedAt: Date | null;
    autoSubmitted: boolean;
    answers: Array<{
      questionId: string;
      selectedOptionIndex: number | null;
      writtenAnswer: string;
      pointsAwarded: number;
      isGraded?: boolean;
    }>;
    earnedPoints?: number | null;
    totalPoints?: number | null;
    score?: number | null;
    scoreEarned: number | null;
    maxScore: number | null;
    percentage: number | null;
    passed: boolean | null;
    isGraded?: boolean;
  };
  hiringConfirmation: {
    recruiterConfirmedAt: Date | null;
    candidateConfirmedAt: Date | null;
    outcomeReason: string;
  };
  interviewDetails?: {
    meetingUrl?: string;
    locationOrPlatform?: string;
    formalMessage?: string;
    sharedAt?: Date | null;
    completedAt?: Date | null;
  };
  interviewStartedAt: Date | null;
  interviewCompletedAt: Date | null;
  updatedAt: Date;
}

interface PipelineInterviewMetrics {
  interviewCompletedAt: Date | null;
  interviewHistory?: Array<{ round: number }>;
}

type PipelineSlotInput = { startAt: string; endAt: string };

function getCurrentInterviewRound(
  pipeline: Pick<
    PipelineSnapshot,
    'currentRound' | 'interviewHistory' | 'status' | 'interviewDetails'
  >
): number {
  const formalMessageRound = pipeline.interviewDetails?.formalMessage?.match(
    /\bround\s+(\d+)\b/i
  );
  const messageRound = formalMessageRound ? Number(formalMessageRound[1]) : 1;
  const historyRound =
    (pipeline.interviewHistory?.length || 0) +
    (pipeline.status === 'interview_scheduled' ? 1 : 0);

  return Math.max(
    pipeline.currentRound || 1,
    historyRound,
    Number.isInteger(messageRound) ? messageRound : 1
  );
}

function countCompletedInterviewRounds(
  pipelines: PipelineInterviewMetrics[]
): number {
  return pipelines.reduce(
    (count, pipeline) =>
      count +
      Math.max(
        pipeline.interviewHistory?.length || 0,
        pipeline.interviewCompletedAt ? 1 : 0
      ),
    0
  );
}

function revalidateHiringViews(): void {
  revalidatePath('/');
  revalidatePath('/recruiter');
  revalidatePath('/recruiter/pipeline');
  revalidatePath('/candidate');
  revalidatePath('/candidate/invitations');
  revalidatePath('/candidates/[id]', 'page');
  revalidatePath('/recruiter/candidates/[id]', 'page');
  revalidatePath('/admin');
}

function validateSlots(slots: PipelineSlotInput[]): Array<{
  slotId: string;
  startAt: Date;
  endAt: Date;
  isBooked: false;
}> {
  if (!Array.isArray(slots) || slots.length < 1 || slots.length > 5) {
    throw new Error('Provide between 1 and 5 date and time slots.');
  }
  const now = Date.now();
  return slots.map((slot) => {
    if (
      !slot ||
      typeof slot !== 'object' ||
      typeof slot.startAt !== 'string' ||
      typeof slot.endAt !== 'string'
    ) {
      throw new Error('Each proposed slot must have a start and end time.');
    }
    const startAt = new Date(slot.startAt);
    const endAt = new Date(slot.endAt);
    if (
      !Number.isFinite(startAt.getTime()) ||
      !Number.isFinite(endAt.getTime()) ||
      startAt.getTime() <= now ||
      endAt.getTime() <= startAt.getTime()
    ) {
      throw new Error('Each slot must be in the future and end after it starts.');
    }
    return { slotId: randomUUID(), startAt, endAt, isBooked: false };
  });
}

function serializeSlot(slot: PipelineSnapshot['proposedSlots'][number]): AssessmentSlotItem {
  return {
    slotId: slot.slotId,
    startAt: new Date(slot.startAt).toISOString(),
    endAt: new Date(slot.endAt).toISOString(),
    isBooked: slot.isBooked,
  };
}

function serializeSelectedSlot(
  slot: PipelineSnapshot['selectedSlot']
): SelectedAssessmentSlot | null {
  return slot
    ? {
        slotId: slot.slotId,
        startAt: new Date(slot.startAt).toISOString(),
        endAt: new Date(slot.endAt).toISOString(),
      }
    : null;
}

function serializeAssessmentResult(
  attempt: PipelineSnapshot['assessmentAttempt'],
  questions: PipelineAssessmentQuestion[],
  passingScorePercent: number | undefined
): AssessmentResultItem | null {
  if (!attempt.submittedAt) return null;
  const answers: AssessmentAnswerResult[] = attempt.answers.map((answer) => {
    return {
      questionId: answer.questionId,
      ...(answer.selectedOptionIndex === null
        ? {}
        : { selectedOptionIndex: answer.selectedOptionIndex }),
      ...(answer.writtenAnswer ? { writtenAnswer: answer.writtenAnswer } : {}),
      pointsAwarded: answer.pointsAwarded,
      isGraded:
        answer.isGraded === true ||
        (answer.isGraded === undefined && typeof answer.pointsAwarded === 'number'),
    };
  });
  const result: AssessmentResultItem = {
    scoreEarned:
      attempt.earnedPoints ??
      attempt.scoreEarned ??
      attempt.score ??
      answers.reduce((total, answer) => total + answer.pointsAwarded, 0),
    maxScore:
      attempt.totalPoints ??
      attempt.maxScore ??
      questions.reduce((total, question) => total + question.points, 0),
    percentage: attempt.percentage ?? 0,
    passed: attempt.passed ?? false,
    gradingStatus:
      attempt.isGraded === true ||
      (attempt.isGraded === undefined &&
        answers.length > 0 &&
        answers.every((answer) => answer.isGraded))
        ? 'graded'
        : 'pending_review',
    ...(passingScorePercent !== undefined ? { passingScorePercent } : {}),
    autoSubmitted: attempt.autoSubmitted,
    submittedAt: new Date(attempt.submittedAt).toISOString(),
    answers,
  };
  return calculateAssessmentScore(result, questions);
}

async function serializePipelines(
  pipelines: PipelineSnapshot[]
): Promise<HiringPipelineItem[]> {
  if (pipelines.length === 0) return [];
  const candidateIds = [...new Set(pipelines.map((pipeline) => pipeline.candidateUserId))];
  const recruiterIds = [...new Set(pipelines.map((pipeline) => pipeline.recruiterUserId))];
  const assessmentIds = [
    ...new Set(
      pipelines
        .map((pipeline) => pipeline.assessmentId)
        .filter((id): id is string => id !== null && id !== '' && Types.ObjectId.isValid(id))
    ),
  ];
  const [candidateProfiles, recruiterProfiles, assessments, publicIds] = await Promise.all([
    CandidateProfile.find({ userId: { $in: candidateIds } })
      .select('userId fullName isVerifiedByAdmin')
      .lean<Array<{ userId?: string; fullName: string; isVerifiedByAdmin?: boolean }>>(),
    RecruiterProfile.find({ userId: { $in: recruiterIds } })
      .select('userId fullName')
      .lean<Array<{ userId: string; fullName: string }>>(),
    assessmentIds.length
      ? Assessment.find({ _id: { $in: assessmentIds } })
          .select('_id title durationMinutes passingScorePercent questions.questionId questions.type questions.prompt questions.points questions.options')
          .lean()
      : Promise.resolve([]),
    Promise.all(
      [...new Set([...candidateIds, ...recruiterIds])].map(async (userId) => [
        userId,
        await ensureUserPublicId(userId),
      ] as const)
    ),
  ]);
  const candidateById = new Map(
    candidateProfiles.map((profile) => [profile.userId || '', profile.fullName])
  );
  const candidateVerificationById = new Map(
    candidateProfiles.map((profile) => [profile.userId || '', profile.isVerifiedByAdmin === true])
  );
  const recruiterById = new Map(
    recruiterProfiles.map((profile) => [profile.userId, profile.fullName])
  );
  const assessmentById = new Map(
    assessments.map((assessment) => [
      assessment._id.toString(),
      {
        title: assessment.title,
        durationMinutes: assessment.durationMinutes,
        passingScorePercent: assessment.passingScorePercent,
        questions: assessment.questions.map((question): PipelineAssessmentQuestion => ({
          questionId: question.questionId,
          type: question.type,
          prompt: question.prompt,
          points: question.points,
          options: question.type === 'mcq' ? question.options : [],
        })),
      },
    ])
  );
  const publicIdByUser = new Map(publicIds);

  return pipelines.map((pipeline) => {
    const assessmentId = pipeline.assessmentId;
    const assessment = assessmentId ? assessmentById.get(assessmentId) : undefined;
    return {
      id: pipeline._id.toString(),
      recruiterUserId: pipeline.recruiterUserId,
      candidateUserId: pipeline.candidateUserId,
      candidateName: candidateById.get(pipeline.candidateUserId) || 'Candidate',
      candidatePublicId: publicIdByUser.get(pipeline.candidateUserId) || undefined,
      candidateIsVerifiedByAdmin:
        candidateVerificationById.get(pipeline.candidateUserId) || false,
      recruiterName: recruiterById.get(pipeline.recruiterUserId) || 'Recruiter',
      recruiterPublicId: publicIdByUser.get(pipeline.recruiterUserId) || undefined,
      companyName: pipeline.companyName,
      roleTitle: pipeline.roleTitle,
      track: pipeline.track,
      status: pipeline.status,
      currentRound: getCurrentInterviewRound(pipeline),
      interviewHistory: (pipeline.interviewHistory || []).map((round) => ({
        round: round.round,
        ...(round.scheduledAt
          ? { scheduledAt: new Date(round.scheduledAt).toISOString() }
          : {}),
        ...(round.platform ? { platform: round.platform } : {}),
        ...(round.meetingLink ? { meetingLink: round.meetingLink } : {}),
        ...(round.formalMessage ? { formalMessage: round.formalMessage } : {}),
        completedAt: new Date(round.completedAt).toISOString(),
      })),
      ...(assessmentId ? { assessmentId } : {}),
      ...(assessment ? { assessmentTitle: assessment.title } : {}),
      ...(assessment ? { assessmentDurationMinutes: assessment.durationMinutes } : {}),
      proposedSlots: pipeline.proposedSlots.map(serializeSlot),
      selectedSlot: serializeSelectedSlot(pipeline.selectedSlot),
      assessmentResult: serializeAssessmentResult(
        pipeline.assessmentAttempt,
        assessment?.questions || [],
        assessment?.passingScorePercent
      ),
      assessmentQuestions: assessment?.questions || [],
      recruiterConfirmedAt: pipeline.hiringConfirmation.recruiterConfirmedAt
        ? new Date(pipeline.hiringConfirmation.recruiterConfirmedAt).toISOString()
        : null,
      candidateConfirmedAt: pipeline.hiringConfirmation.candidateConfirmedAt
        ? new Date(pipeline.hiringConfirmation.candidateConfirmedAt).toISOString()
        : null,
      outcomeReason: pipeline.hiringConfirmation.outcomeReason || '',
      interviewDetails: {
        meetingUrl: pipeline.interviewDetails?.meetingUrl || '',
        locationOrPlatform: pipeline.interviewDetails?.locationOrPlatform || '',
        formalMessage: pipeline.interviewDetails?.formalMessage || '',
        sharedAt: pipeline.interviewDetails?.sharedAt
          ? new Date(pipeline.interviewDetails.sharedAt).toISOString()
          : null,
        completedAt: pipeline.interviewDetails?.completedAt
          ? new Date(pipeline.interviewDetails.completedAt).toISOString()
          : null,
      } satisfies InterviewDetailsItem,
      interviewStartedAt: pipeline.interviewStartedAt
        ? new Date(pipeline.interviewStartedAt).toISOString()
        : null,
      interviewCompletedAt: pipeline.interviewCompletedAt
        ? new Date(pipeline.interviewCompletedAt).toISOString()
        : null,
      updatedAt: new Date(pipeline.updatedAt).toISOString(),
    };
  });
}

async function syncDeadlines(userId: string, role: UserRole): Promise<void> {
  await connectDB();
  const now = new Date();
  const pipelineFilter =
    role === 'admin'
      ? {}
      : role === 'candidate'
        ? { candidateUserId: userId }
        : { recruiterUserId: userId };
  const relevantStatuses: HiringPipelineStatus[] = ['slot_selected', 'interview_scheduled'];
  const due = await HiringPipeline.find({
    ...pipelineFilter,
    status: { $in: relevantStatuses },
    'selectedSlot.endAt': { $lt: now },
    interviewStartedAt: null,
    'assessmentAttempt.startedAt': null,
  }).lean<PipelineSnapshot[]>();

  for (const pipeline of due) {
    const noShow = await HiringPipeline.findOneAndUpdate(
      {
        _id: pipeline._id,
        status: { $in: relevantStatuses },
        'selectedSlot.endAt': { $lt: now },
        interviewStartedAt: null,
        'assessmentAttempt.startedAt': null,
      },
      {
        $set: {
          status: 'no_show',
          'hiringConfirmation.outcomeReason': 'The scheduled appointment ended without completion.',
          updatedAt: now,
        },
      },
      { returnDocument: 'after' }
    ).lean<PipelineSnapshot | null>();
    if (!noShow) continue;
    const dedupeKey = `missed_${noShow._id.toString()}`;
    await Promise.all([
      createNotification({
        recipientUserId: noShow.candidateUserId,
        type: 'deadline_missed',
        title: 'Missed Hiring Appointment',
        message: `${noShow.companyName} marked the ${noShow.roleTitle} appointment as missed.`,
        actorCompanyName: noShow.companyName,
        linkUrl: '/candidate',
        dedupeKey,
      }),
      createNotification({
        recipientUserId: noShow.recruiterUserId,
        type: 'deadline_missed',
        title: 'Candidate No-Show',
        message: `The scheduled ${noShow.roleTitle} appointment was marked as a no-show.`,
        actorCompanyName: noShow.companyName,
        linkUrl: '/recruiter/pipeline',
        dedupeKey,
      }),
    ]);
  }

  const nextDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const upcoming = await HiringPipeline.find({
    ...pipelineFilter,
    status: { $in: relevantStatuses },
    'selectedSlot.startAt': { $gte: now, $lte: nextDay },
  }).lean<PipelineSnapshot[]>();
  for (const pipeline of upcoming) {
    const when = new Date(pipeline.selectedSlot?.startAt || now).toLocaleString();
    const dedupeKey = `reminder_${pipeline._id.toString()}`;
    await Promise.all([
      createNotification({
        recipientUserId: pipeline.candidateUserId,
        type: 'deadline_reminder',
        title: 'Upcoming Hiring Appointment',
        message: `${pipeline.companyName} scheduled ${pipeline.roleTitle} for ${when}.`,
        actorCompanyName: pipeline.companyName,
        linkUrl: '/candidate',
        dedupeKey,
      }),
      createNotification({
        recipientUserId: pipeline.recruiterUserId,
        type: 'deadline_reminder',
        title: 'Upcoming Hiring Appointment',
        message: `${pipeline.roleTitle} with the candidate is scheduled for ${when}.`,
        actorCompanyName: pipeline.companyName,
        linkUrl: '/recruiter/pipeline',
        dedupeKey,
      }),
    ]);
  }
}

export async function syncPipelineDeadlinesForUser(
  userId: string,
  role: UserRole
): Promise<void> {
  const { session } = await requireRoleSession([role], { allowPendingRecruiter: true });
  if (session.user.id !== userId) throw new Error('You can only sync your own hiring pipeline.');
  await syncDeadlines(userId, role);
}

export async function createHiringInvite(input: {
  candidateUserId: string;
  roleTitle: string;
  track: HiringTrack;
  assessmentId?: string;
  slots: PipelineSlotInput[];
  interviewDetails?: {
    meetingUrl?: string;
    locationOrPlatform?: string;
    formalMessage?: string;
  };
}): Promise<{ pipelineId: string }> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!input || typeof input !== 'object') throw new Error('Invitation details are required.');
  const candidateUserId =
    typeof input.candidateUserId === 'string' ? input.candidateUserId.trim() : '';
  const roleTitle = typeof input.roleTitle === 'string' ? input.roleTitle.trim() : '';
  if (!Types.ObjectId.isValid(candidateUserId)) throw new Error('Select a valid candidate.');
  if (!roleTitle || roleTitle.length > 120) throw new Error('Role title is required (max 120 characters).');
  if (input.track !== 'assessment_first' && input.track !== 'direct_interview') {
    throw new Error('Select a valid hiring track.');
  }
  const proposedSlots = validateSlots(input.slots);
  await connectDB();

  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const [candidate, candidateAccount, recruiter] = await Promise.all([
    CandidateProfile.findOne({
      userId: candidateUserId,
      isPublished: { $ne: false },
    }).select('userId'),
    database.collection('user').findOne(
      {
        _id: new Types.ObjectId(candidateUserId),
        role: 'candidate',
        status: { $ne: 'suspended' },
        deletedAt: null,
      },
      { projection: { _id: 1 } }
    ),
    RecruiterProfile.findOne({ userId: session.user.id }).select('companyName fullName'),
  ]);
  if (!candidate || !candidateAccount) throw new Error('This candidate profile is not available.');
  if (!recruiter) throw new Error('Complete your recruiter profile before inviting candidates.');

  let assessmentId: string | null = null;
  if (input.track === 'assessment_first') {
    if (!input.assessmentId || !Types.ObjectId.isValid(input.assessmentId)) {
      throw new Error('Select an assessment for this hiring track.');
    }
    const assessment = await Assessment.findOne({
      _id: new Types.ObjectId(input.assessmentId),
      recruiterUserId: session.user.id,
    }).select('_id');
    if (!assessment) throw new Error('The selected assessment is not available.');
    assessmentId = assessment._id.toString();
  }

  const companyName = recruiter.companyName.trim() || recruiter.fullName;
  let initialInterviewDetails:
    | {
        meetingUrl: string;
        locationOrPlatform: string;
        formalMessage: string;
        sharedAt: Date | null;
      }
    | undefined;
  if (input.track === 'direct_interview' && input.interviewDetails) {
    const meetingUrl =
      typeof input.interviewDetails.meetingUrl === 'string'
        ? input.interviewDetails.meetingUrl.trim()
        : '';
    const locationOrPlatform =
      typeof input.interviewDetails.locationOrPlatform === 'string'
        ? input.interviewDetails.locationOrPlatform.trim()
        : '';
    const formalMessage =
      typeof input.interviewDetails.formalMessage === 'string'
        ? input.interviewDetails.formalMessage.trim()
        : '';
    if (meetingUrl) {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(meetingUrl);
      } catch {
        throw new Error('Enter a valid interview URL using http:// or https://.');
      }
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('Interview URLs must use http:// or https://.');
      }
      if (!locationOrPlatform) {
        throw new Error('Choose a platform for the interview link.');
      }
      if (meetingUrl.length > 2048) {
        throw new Error('Meeting URL must be 2,048 characters or fewer.');
      }
      initialInterviewDetails = {
        meetingUrl: parsedUrl.href,
        locationOrPlatform,
        formalMessage,
        sharedAt: new Date(),
      };
    } else if (locationOrPlatform || formalMessage) {
      if (locationOrPlatform.length > 80 || formalMessage.length > 600) {
        throw new Error('Interview platform or message exceeds the allowed length.');
      }
      const isOnsite = locationOrPlatform.toLowerCase().startsWith('onsite office');
      initialInterviewDetails = {
        meetingUrl: '',
        locationOrPlatform,
        formalMessage,
        sharedAt: isOnsite && locationOrPlatform.length > 'Onsite Office:'.length
          ? new Date()
          : null,
      };
    }
  }
  const existingActive = await HiringPipeline.findOne({
    recruiterUserId: session.user.id,
    candidateUserId,
    status: { $in: ACTIVE_PIPELINE_STATUSES },
  }).lean();
  if (existingActive) {
    throw new Error('This candidate already has an active invitation or interview in progress.');
  }
  const pipeline = await HiringPipeline.create({
    recruiterUserId: session.user.id,
    candidateUserId,
    companyName,
    roleTitle,
    track: input.track,
    assessmentId,
    status: 'invited',
    proposedSlots,
    ...(initialInterviewDetails ? { interviewDetails: initialInterviewDetails } : {}),
  });
  const pipelineId = pipeline._id.toString();
  await createNotification({
    recipientUserId: candidateUserId,
    type: input.track === 'assessment_first' ? 'assessment_assigned' : 'invite_received',
    title: input.track === 'assessment_first' ? 'Assessment Invitation' : 'Interview Invitation',
    message: `${companyName} invited you to continue for ${roleTitle}.`,
    actorCompanyName: companyName,
    linkUrl: '/candidate',
    dedupeKey: `pipeline_invite:${pipelineId}`,
  });
  revalidateHiringViews();
  return { pipelineId };
}

export async function selectPipelineSlot(
  pipelineId: string,
  slotId: string
): Promise<void> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId) || typeof slotId !== 'string' || !slotId.trim()) {
    throw new Error('Select a valid date and time.');
  }
  await connectDB();
  const id = new Types.ObjectId(pipelineId);
  const pipeline = await HiringPipeline.findOne({
    _id: id,
    candidateUserId: session.user.id,
    status: { $in: ['invited', 'interview_slots_proposed'] },
  }).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This pipeline is not accepting a slot selection.');
  const slot = pipeline.proposedSlots.find((item) => item.slotId === slotId && !item.isBooked);
  if (!slot) throw new Error('That date and time is no longer available.');
  const isInterviewSlot = pipeline.status === 'interview_slots_proposed';
  const nextStatus: HiringPipelineStatus =
    isInterviewSlot || pipeline.track === 'direct_interview'
      ? 'interview_scheduled'
      : 'slot_selected';
  const updated = await HiringPipeline.findOneAndUpdate(
    {
      _id: id,
      candidateUserId: session.user.id,
      status: pipeline.status,
      proposedSlots: { $elemMatch: { slotId, isBooked: false } },
    },
    {
      $set: {
        'proposedSlots.$.isBooked': true,
        selectedSlot: { slotId, startAt: slot.startAt, endAt: slot.endAt },
        status: nextStatus,
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!updated) throw new Error('That date and time was just booked. Choose another slot.');

  await createNotification({
    recipientUserId: updated.recruiterUserId,
    type: 'hiring_update',
    title: 'Candidate Selected a Time',
    message: `${updated.companyName} candidate selected ${new Date(slot.startAt).toLocaleString()} for ${updated.roleTitle}.`,
    actorCompanyName: updated.companyName,
    linkUrl: '/recruiter/pipeline',
    dedupeKey: `slot_selected:${pipelineId}:${slotId}`,
  });
  revalidateHiringViews();
}

export async function assignPipelineAssessment(
  pipelineId: string,
  assessmentId: string
): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId) || !Types.ObjectId.isValid(assessmentId)) {
    throw new Error('Select a valid hiring pipeline and assessment.');
  }
  await connectDB();
  const assessment = await Assessment.findOne({
    _id: new Types.ObjectId(assessmentId),
    recruiterUserId: session.user.id,
  })
    .select('_id')
    .lean<{ _id: Types.ObjectId } | null>();
  if (!assessment) throw new Error('The selected assessment is not available.');

  const updated = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'slot_selected',
      track: 'assessment_first',
      'assessmentAttempt.startedAt': null,
    },
    {
      $set: {
        assessmentId: assessment._id.toString(),
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!updated) {
    throw new Error('Assessment can only be assigned before the candidate starts it.');
  }
  await createNotification({
    recipientUserId: updated.candidateUserId,
    type: 'assessment_assigned',
    title: 'Assessment Assignment Updated',
    message: `${updated.companyName} updated the assessment for ${updated.roleTitle}.`,
    actorCompanyName: updated.companyName,
    linkUrl: `/candidate/assessments/${pipelineId}`,
    dedupeKey: `assessment_reassigned:${pipelineId}:${assessment._id.toString()}:${updated.updatedAt.getTime()}`,
  });
  revalidateHiringViews();
}

export async function declinePipelineInvitation(
  pipelineId: string,
  reason = ''
): Promise<void> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring invitation not found.');
  const outcomeReason = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  await connectDB();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      candidateUserId: session.user.id,
      status: 'invited',
    },
    {
      $set: {
        status: 'rejected',
        'hiringConfirmation.outcomeReason':
          outcomeReason || 'Candidate declined the invitation.',
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This invitation is no longer available to decline.');
  await createNotification({
    recipientUserId: pipeline.recruiterUserId,
    type: 'hiring_update',
    title: 'Candidate Declined Invitation',
    message: `The candidate declined the ${pipeline.roleTitle} invitation.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/recruiter',
    dedupeKey: `pipeline_declined:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function withdrawPipelineInvitation(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring invitation not found.');
  await connectDB();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'invited',
    },
    {
      $set: {
        status: 'rejected',
        'hiringConfirmation.outcomeReason': 'Recruiter withdrew the invitation.',
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('Only an unanswered invitation can be withdrawn.');
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Hiring Invitation Withdrawn',
    message: `${pipeline.companyName} withdrew the ${pipeline.roleTitle} invitation.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
    dedupeKey: `pipeline_withdrawn:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function advanceToInterview(
  pipelineId: string,
  payload: {
    proposedSlots: PipelineSlotInput[];
    targetRound?: number;
    meetingUrl?: string;
    locationOrPlatform?: string;
    formalMessage?: string;
  }
): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  if (!payload || typeof payload !== 'object') throw new Error('Interview details are required.');
  const proposedSlots = validateSlots(payload.proposedSlots);
  const meetingUrl = typeof payload.meetingUrl === 'string' ? payload.meetingUrl.trim() : '';
  const locationOrPlatform =
    typeof payload.locationOrPlatform === 'string' ? payload.locationOrPlatform.trim() : '';
  const formalMessage =
    typeof payload.formalMessage === 'string' ? payload.formalMessage.trim() : '';
  if (meetingUrl.length > 2048 || locationOrPlatform.length > 80 || formalMessage.length > 600) {
    throw new Error('Interview details exceed the allowed length.');
  }
  let normalizedMeetingUrl = '';
  let sharedAt: Date | null = null;
  if (meetingUrl) {
    let url: URL;
    try {
      url = new URL(meetingUrl);
    } catch {
      throw new Error('Enter a valid interview URL using http:// or https://.');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Interview URLs must use http:// or https://.');
    }
    if (!locationOrPlatform) throw new Error('Choose a platform for the interview link.');
    normalizedMeetingUrl = url.href;
    sharedAt = new Date();
  } else if (locationOrPlatform.toLowerCase().startsWith('onsite office')) {
    if (locationOrPlatform.length <= 'Onsite Office:'.length) {
      throw new Error('Enter the onsite interview location.');
    }
    sharedAt = new Date();
  }
  await connectDB();
  const id = new Types.ObjectId(pipelineId);
  const completedPipeline = await HiringPipeline.findOne({
    _id: id,
    recruiterUserId: session.user.id,
    status: 'interview_completed',
  }).lean<PipelineSnapshot | null>();

  if (completedPipeline) {
    if (proposedSlots.length !== 1) {
      throw new Error('Choose exactly one time slot for the next interview round.');
    }
    const expectedRound = getCurrentInterviewRound(completedPipeline) + 1;
    const targetRound = payload.targetRound ?? expectedRound;
    if (!Number.isInteger(targetRound) || targetRound !== expectedRound) {
      throw new Error('Refresh the pipeline before scheduling the next interview round.');
    }
    const slot = proposedSlots[0];
    const now = new Date();
    const pipeline = await HiringPipeline.findOneAndUpdate(
      {
        _id: id,
        recruiterUserId: session.user.id,
        status: 'interview_completed',
      },
      {
        $set: {
          status: 'interview_scheduled',
          currentRound: targetRound,
          proposedSlots: [{ ...slot, isBooked: true }],
          selectedSlot: {
            slotId: slot.slotId,
            startAt: slot.startAt,
            endAt: slot.endAt,
          },
          interviewDetails: {
            meetingUrl: normalizedMeetingUrl,
            locationOrPlatform,
            formalMessage,
            sharedAt: now,
            completedAt: null,
          },
          interviewStartedAt: null,
          interviewCompletedAt: null,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' }
    ).lean<PipelineSnapshot | null>();
    if (!pipeline) {
      throw new Error('This interview round changed before the next round could be scheduled.');
    }
    await createNotification({
      recipientUserId: pipeline.candidateUserId,
      type: 'hiring_update',
      title: `Round ${targetRound} Interview Scheduled`,
      message: `You have been invited to Round ${targetRound} interview for ${pipeline.roleTitle} at ${pipeline.companyName}.`,
      actorCompanyName: pipeline.companyName,
      linkUrl: '/candidate/invitations',
      dedupeKey: `interview_round_scheduled:${pipelineId}:${targetRound}`,
    });
    revalidateHiringViews();
    return;
  }

  const targetRound = payload.targetRound ?? 1;
  if (!Number.isInteger(targetRound) || targetRound !== 1) {
    throw new Error('The first scheduled interview must be Round 1.');
  }
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: id,
      recruiterUserId: session.user.id,
      status: { $in: ['slot_selected', 'assessment_in_progress', 'assessment_completed'] },
      track: 'assessment_first',
    },
    {
      $set: {
        status: 'interview_slots_proposed',
        proposedSlots,
        selectedSlot: null,
        currentRound: targetRound,
        interviewDetails: {
          meetingUrl: normalizedMeetingUrl,
          locationOrPlatform,
          formalMessage,
          sharedAt,
          completedAt: null,
        },
        interviewStartedAt: null,
        interviewCompletedAt: null,
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) {
    throw new Error('This pipeline is not ready to schedule an interview.');
  }
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Interview Times Available',
    message: `${pipeline.companyName} proposed interview times for ${pipeline.roleTitle}.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
    dedupeKey: `interview_slots:${pipelineId}:${pipeline.updatedAt.getTime()}`,
  });
  revalidateHiringViews();
}

export async function proposeInterviewSlots(
  pipelineId: string,
  slots: PipelineSlotInput[]
): Promise<void> {
  await advanceToInterview(pipelineId, { proposedSlots: slots });
}

export async function shareInterviewDetails(
  pipelineId: string,
  payload: {
    meetingUrl: string;
    locationOrPlatform: string;
    formalMessage: string;
  }
): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  if (!payload || typeof payload !== 'object') {
    throw new Error('Interview details are required.');
  }
  const meetingUrl =
    typeof payload.meetingUrl === 'string' ? payload.meetingUrl.trim() : '';
  const locationOrPlatform =
    typeof payload.locationOrPlatform === 'string'
      ? payload.locationOrPlatform.trim()
      : '';
  const formalMessage =
    typeof payload.formalMessage === 'string' ? payload.formalMessage.trim() : '';
  let normalizedMeetingUrl = '';
  if (meetingUrl.length > 2048) {
    throw new Error('Meeting URL must be 2,048 characters or fewer.');
  }
  if (locationOrPlatform.length > 80) {
    throw new Error('Platform or location must be 80 characters or fewer.');
  }
  if (formalMessage.length > 600) {
    throw new Error('Interview instructions must be 600 characters or fewer.');
  }

  if (meetingUrl) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(meetingUrl);
    } catch {
      throw new Error('Enter a valid interview URL using http:// or https://.');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Interview URLs must use http:// or https://.');
    }
    normalizedMeetingUrl = parsedUrl.href;
  } else if (!locationOrPlatform.toLowerCase().startsWith('onsite office')) {
    throw new Error('Add a meeting URL or select an onsite location.');
  }
  if (!locationOrPlatform) {
    throw new Error('Select a platform or enter the onsite location.');
  }

  await connectDB();
  const now = new Date();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'interview_scheduled',
    },
    {
      $set: {
        interviewDetails: {
          meetingUrl: normalizedMeetingUrl,
          locationOrPlatform,
          formalMessage,
          sharedAt: now,
        },
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('Interview details can only be shared for a scheduled interview.');

  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Interview Meeting Details Ready',
    message: `${pipeline.companyName} shared the interview link & instructions for ${pipeline.roleTitle}`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
  });
  revalidateHiringViews();
}

export async function rejectHiringPipeline(
  pipelineId: string,
  reason = ''
): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  const outcomeReason = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  await connectDB();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: {
        $in: [
          'invited',
          'slot_selected',
          'assessment_in_progress',
          'assessment_completed',
          'interview_slots_proposed',
          'interview_scheduled',
          'interview_completed',
        ],
      },
    },
    {
      $set: {
        status: 'rejected',
        'hiringConfirmation.outcomeReason': outcomeReason,
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This pipeline cannot be rejected in its current stage.');
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Hiring Pipeline Update',
    message: `${pipeline.companyName} has ended the hiring process for ${pipeline.roleTitle}.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
    dedupeKey: `pipeline_rejected:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function rejectPipelineCandidate(
  pipelineId: string,
  reason = ''
): Promise<void> {
  await rejectHiringPipeline(pipelineId, reason);
}

export async function markPipelineNoShow(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  await connectDB();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'interview_scheduled',
    },
    {
      $set: {
        status: 'no_show',
        'hiringConfirmation.outcomeReason': 'Marked no-show by recruiter.',
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('Only a scheduled interview can be marked no-show.');
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'deadline_missed',
    title: 'Interview Marked as No-Show',
    message: `${pipeline.companyName} marked the ${pipeline.roleTitle} interview as a no-show.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
    dedupeKey: `pipeline_no_show:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function startPipelineInterview(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  await connectDB();
  const now = new Date();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'interview_scheduled',
      'selectedSlot.startAt': { $lte: now },
      'selectedSlot.endAt': { $gte: now },
      interviewStartedAt: null,
    },
    { $set: { interviewStartedAt: now, updatedAt: now } },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('The interview can be started during its scheduled time.');
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Interview Started',
    message: `${pipeline.companyName} started your ${pipeline.roleTitle} interview.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate',
    dedupeKey: `interview_started:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function markPipelineInterviewConducted(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  await connectDB();
  const now = new Date();
  const scheduledPipeline = await HiringPipeline.findOne({
    _id: new Types.ObjectId(pipelineId),
    recruiterUserId: session.user.id,
    status: 'interview_scheduled',
  }).lean<PipelineSnapshot | null>();
  if (!scheduledPipeline) {
    throw new Error('Only a scheduled interview can be marked complete.');
  }
  const currentRound = getCurrentInterviewRound(scheduledPipeline);
  const completedRound: IInterviewHistoryRound = {
    round: currentRound,
    ...(scheduledPipeline.selectedSlot
      ? { scheduledAt: scheduledPipeline.selectedSlot.startAt }
      : {}),
    ...(scheduledPipeline.interviewDetails?.locationOrPlatform
      ? { platform: scheduledPipeline.interviewDetails.locationOrPlatform }
      : {}),
    ...(scheduledPipeline.interviewDetails?.meetingUrl
      ? { meetingLink: scheduledPipeline.interviewDetails.meetingUrl }
      : {}),
    ...(scheduledPipeline.interviewDetails?.formalMessage
      ? { formalMessage: scheduledPipeline.interviewDetails.formalMessage }
      : {}),
    completedAt: now,
  };
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      recruiterUserId: session.user.id,
      status: 'interview_scheduled',
      updatedAt: scheduledPipeline.updatedAt,
    },
    {
      $set: {
        status: 'interview_completed',
        currentRound,
        'interviewDetails.completedAt': now,
        interviewCompletedAt: now,
        updatedAt: now,
      },
      $push: { interviewHistory: completedRound },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This interview changed before it could be marked complete.');
  await createNotification({
    recipientUserId: pipeline.candidateUserId,
    type: 'hiring_update',
    title: 'Interview Completed',
    message: `Your interview for ${pipeline.roleTitle} at ${pipeline.companyName} is completed. Waiting for interviewer decision.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/candidate/invitations',
    dedupeKey: `interview_completed_milestone:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function sendPipelineOffer(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  await connectDB();
  const now = new Date();
  const pipeline = await HiringPipeline.findOne({
    _id: new Types.ObjectId(pipelineId),
    recruiterUserId: session.user.id,
    status: { $in: ['interview_scheduled', 'interview_completed'] },
  }).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This interview is no longer available for an offer.');
  const updated = await HiringPipeline.findOneAndUpdate(
    {
      _id: pipeline._id,
      recruiterUserId: session.user.id,
      status: { $in: ['interview_scheduled', 'interview_completed'] },
    },
    {
      $set: {
        status: 'offer_sent',
        'hiringConfirmation.recruiterConfirmedAt': now,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!updated) throw new Error('The pipeline changed before the offer could be sent.');
  await createNotification({
    recipientUserId: updated.candidateUserId,
    type: 'hiring_update',
    title: 'Offer Received',
    message: `${updated.companyName} sent you an offer for ${updated.roleTitle}.`,
    actorCompanyName: updated.companyName,
    linkUrl: '/candidate',
    dedupeKey: `offer_sent:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function confirmCandidateHire(pipelineId: string): Promise<void> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring offer not found.');
  await connectDB();
  const now = new Date();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      candidateUserId: session.user.id,
      status: 'offer_sent',
      'hiringConfirmation.recruiterConfirmedAt': { $ne: null },
      'hiringConfirmation.candidateConfirmedAt': null,
    },
    {
      $set: {
        status: 'hired',
        'hiringConfirmation.candidateConfirmedAt': now,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This offer is no longer available to confirm.');
  await createNotification({
    recipientUserId: pipeline.recruiterUserId,
    type: 'hiring_update',
    title: 'Candidate Accepted the Offer',
    message: `The candidate accepted the offer for ${pipeline.roleTitle}.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/recruiter/pipeline',
    dedupeKey: `candidate_hired:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function recruiterConfirmHire(pipelineId: string): Promise<void> {
  await sendPipelineOffer(pipelineId);
}

export async function candidateConfirmHire(pipelineId: string): Promise<void> {
  await confirmCandidateHire(pipelineId);
}

export async function declineCandidateOffer(
  pipelineId: string,
  reason = ''
): Promise<void> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring offer not found.');
  await connectDB();
  const pipeline = await HiringPipeline.findOneAndUpdate(
    {
      _id: new Types.ObjectId(pipelineId),
      candidateUserId: session.user.id,
      status: 'offer_sent',
    },
    {
      $set: {
        status: 'rejected',
        'hiringConfirmation.outcomeReason':
          typeof reason === 'string' ? reason.trim().slice(0, 300) : '',
        updatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean<PipelineSnapshot | null>();
  if (!pipeline) throw new Error('This offer is no longer available to decline.');
  await createNotification({
    recipientUserId: pipeline.recruiterUserId,
    type: 'hiring_update',
    title: 'Candidate Declined the Offer',
    message: `The candidate declined the offer for ${pipeline.roleTitle}.`,
    actorCompanyName: pipeline.companyName,
    linkUrl: '/recruiter/pipeline',
    dedupeKey: `candidate_declined:${pipelineId}`,
  });
  revalidateHiringViews();
}

export async function getMyHiringPipelines(): Promise<HiringPipelineItem[]> {
  const { session, user } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const role = user.role;
  await syncDeadlines(session.user.id, role);
  const filter =
    role === 'candidate'
      ? { candidateUserId: session.user.id }
      : { recruiterUserId: session.user.id };
  const pipelines = await HiringPipeline.find(filter)
    .select(
      '_id recruiterUserId candidateUserId companyName roleTitle track assessmentId status currentRound interviewHistory proposedSlots selectedSlot assessmentAttempt hiringConfirmation interviewDetails interviewStartedAt interviewCompletedAt updatedAt'
    )
    .sort({ updatedAt: -1 })
    .lean<PipelineSnapshot[]>();
  return serializePipelines(pipelines);
}

export async function getCareerFunnelData(): Promise<CareerFunnelData> {
  const { session } = await requireRoleSession(['candidate']);
  await connectDB();
  const pipelines = await HiringPipeline.find({ candidateUserId: session.user.id })
    .select('status assessmentAttempt.percentage interviewCompletedAt interviewHistory.round hiringConfirmation.recruiterConfirmedAt')
    .lean<Array<{
      status: HiringPipelineStatus;
      assessmentAttempt: { percentage: number | null };
      interviewCompletedAt: Date | null;
      interviewHistory?: Array<{ round: number }>;
      hiringConfirmation: { recruiterConfirmedAt: Date | null };
    }>>();
  const completedAssessments = pipelines.filter(
    (pipeline) => pipeline.assessmentAttempt.percentage !== null
  );
  return {
    invitesReceived: pipelines.length,
    assessmentsTaken: completedAssessments.length,
    averageAssessmentScorePercent: completedAssessments.length
      ? Math.round(
          completedAssessments.reduce(
            (total, pipeline) => total + (pipeline.assessmentAttempt.percentage || 0),
            0
          ) / completedAssessments.length
        )
      : 0,
    interviewsAttended: countCompletedInterviewRounds(pipelines),
    offersReceived: pipelines.filter(
      (pipeline) => pipeline.hiringConfirmation.recruiterConfirmedAt !== null
    ).length,
    hired: pipelines.filter((pipeline) => pipeline.status === 'hired').length,
    rejected: pipelines.filter((pipeline) => pipeline.status === 'rejected').length,
    noShows: pipelines.filter((pipeline) => pipeline.status === 'no_show').length,
  };
}

export async function getHiringFunnelData(): Promise<HiringFunnelData> {
  const { session } = await requireRoleSession(['recruiter'], { allowPendingRecruiter: true });
  await connectDB();
  const pipelines = await HiringPipeline.find({ recruiterUserId: session.user.id })
    .select('status assessmentAttempt.percentage interviewCompletedAt interviewHistory.round hiringConfirmation.recruiterConfirmedAt')
    .lean<Array<{
      status: HiringPipelineStatus;
      assessmentAttempt: { percentage: number | null };
      interviewCompletedAt: Date | null;
      interviewHistory?: Array<{ round: number }>;
      hiringConfirmation: { recruiterConfirmedAt: Date | null };
    }>>();
  return {
    invitationsSent: pipelines.length,
    assessmentsTaken: pipelines.filter(
      (pipeline) => pipeline.assessmentAttempt.percentage !== null
    ).length,
    interviewsConducted: countCompletedInterviewRounds(pipelines),
    offersOrHired: pipelines.filter(
      (pipeline) => pipeline.hiringConfirmation.recruiterConfirmedAt !== null
    ).length,
    rejections: pipelines.filter((pipeline) => pipeline.status === 'rejected').length,
    candidateNoShows: pipelines.filter((pipeline) => pipeline.status === 'no_show').length,
  };
}

export async function getHiringPipelineAudit(): Promise<HiringPipelineAuditItem[]> {
  const { session } = await requireRoleSession(['admin']);
  await syncDeadlines(session.user.id, 'admin');
  await connectDB();
  const pipelines = await HiringPipeline.find()
    .sort({ updatedAt: -1 })
    .lean<PipelineSnapshot[]>();
  const items = await serializePipelines(pipelines);
  return items.map((item) => ({
    id: item.id,
    candidateName: item.candidateName,
    candidatePublicId: item.candidatePublicId,
    recruiterName: item.recruiterName,
    recruiterPublicId: item.recruiterPublicId,
    companyName: item.companyName,
    roleTitle: item.roleTitle,
    track: item.track,
    status: item.status,
    ...(item.assessmentTitle ? { assessmentTitle: item.assessmentTitle } : {}),
    scoreEarned: item.assessmentResult?.scoreEarned ?? null,
    maxScore: item.assessmentResult?.maxScore ?? null,
    recruiterConfirmedAt: item.recruiterConfirmedAt,
    candidateConfirmedAt: item.candidateConfirmedAt,
    updatedAt: item.updatedAt,
  }));
}
