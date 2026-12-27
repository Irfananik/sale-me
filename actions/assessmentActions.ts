'use server';

import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { revalidatePath } from 'next/cache';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { Assessment, type IAssessmentQuestion } from '@/models/Assessment';
import { HiringPipeline, type IPipelineAnswer } from '@/models/HiringPipeline';
import type {
  AssessmentAnswerDraft,
  AssessmentAttemptItem,
  AssessmentBuilderItem,
  AssessmentQuestionDraft,
  AssessmentResultItem,
  AssessmentQuestionPublic,
  HiringTrack,
} from '@/types';

interface AssessmentPipelineSnapshot {
  _id: Types.ObjectId;
  recruiterUserId: string;
  candidateUserId: string;
  track: HiringTrack;
  assessmentId: string | null;
  status: string;
  assessmentAttempt: {
    startedAt: Date | null;
    expiresAt: Date | null;
    submittedAt: Date | null;
    autoSubmitted: boolean;
    answers: IPipelineAnswer[];
    earnedPoints?: number | null;
    totalPoints?: number | null;
    score?: number | null;
    scoreEarned: number | null;
    maxScore: number | null;
    percentage: number | null;
    passed: boolean | null;
    isGraded?: boolean;
  };
  updatedAt: Date;
}

function trimString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function serializeResult(
  attempt: AssessmentPipelineSnapshot['assessmentAttempt'],
  passingScorePercent?: number
): AssessmentResultItem | null {
  if (!attempt.submittedAt) return null;
  const answers = attempt.answers.map((answer) => ({
    questionId: answer.questionId,
    ...(answer.selectedOptionIndex === null
      ? {}
      : { selectedOptionIndex: answer.selectedOptionIndex }),
    ...(answer.writtenAnswer ? { writtenAnswer: answer.writtenAnswer } : {}),
    pointsAwarded: answer.pointsAwarded,
    isGraded:
      answer.isGraded === true ||
      (answer.isGraded === undefined && typeof answer.pointsAwarded === 'number'),
  }));
  const scoreEarned =
    attempt.earnedPoints ??
    attempt.scoreEarned ??
    attempt.score ??
    answers.reduce((total, answer) => total + answer.pointsAwarded, 0);
  const maxScore = attempt.totalPoints ?? attempt.maxScore ?? 0;
  const percentage =
    maxScore > 0
      ? Math.round((scoreEarned / maxScore) * 100)
      : attempt.percentage ?? 0;
  const isGraded =
    attempt.isGraded === true ||
    (attempt.isGraded === undefined &&
      answers.length > 0 &&
      answers.every((answer) => answer.isGraded));
  return {
    scoreEarned,
    maxScore,
    percentage,
    passed:
      passingScorePercent === undefined
        ? attempt.passed ?? false
        : percentage >= passingScorePercent,
    gradingStatus: isGraded ? 'graded' : 'pending_review',
    ...(passingScorePercent !== undefined ? { passingScorePercent } : {}),
    autoSubmitted: attempt.autoSubmitted,
    submittedAt: attempt.submittedAt.toISOString(),
    answers,
  };
}

function serializeQuestion(question: IAssessmentQuestion): AssessmentQuestionPublic {
  return {
    questionId: question.questionId,
    type: question.type,
    prompt: question.prompt,
    points: question.points,
    options: question.type === 'mcq' ? question.options : [],
  };
}

function validateQuestion(
  question: AssessmentQuestionDraft
): Omit<IAssessmentQuestion, 'questionId'> {
  if (!question || typeof question !== 'object') {
    throw new Error('Each assessment question must be a valid object.');
  }
  const prompt = trimString(question.prompt);
  if (!prompt || prompt.length > 2000) {
    throw new Error('Each question needs a prompt of 1–2,000 characters.');
  }
  if (!Number.isInteger(question.points) || question.points < 1 || question.points > 1000) {
    throw new Error('Question points must be a whole number between 1 and 1,000.');
  }
  if (question.type === 'mcq') {
    if (!Array.isArray(question.options)) {
      throw new Error('Multiple-choice questions need 2–5 options.');
    }
    const options = question.options.map(trimString);
    if (options.length < 2 || options.length > 5 || options.some((option) => !option)) {
      throw new Error('Multiple-choice questions need 2–5 non-empty options.');
    }
    if (
      !Number.isInteger(question.correctOptionIndex) ||
      question.correctOptionIndex === null ||
      question.correctOptionIndex < 0 ||
      question.correctOptionIndex >= options.length
    ) {
      throw new Error('Choose the correct multiple-choice answer.');
    }
    return {
      type: 'mcq',
      prompt,
      points: question.points,
      options,
      correctOptionIndex: question.correctOptionIndex,
      expectedKeywords: [],
    };
  }
  if (question.type !== 'short_answer') {
    throw new Error('Choose a valid question type.');
  }
  if (!Array.isArray(question.expectedKeywords)) {
    throw new Error('Short-answer grading keywords must be a list.');
  }
  const expectedKeywords = question.expectedKeywords
    .map(trimString)
    .filter(Boolean)
    .slice(0, 30);
  if (expectedKeywords.length === 0 || expectedKeywords.length !== question.expectedKeywords.length) {
    throw new Error('Short-answer questions need one or more non-empty grading keywords.');
  }
  return {
    type: 'short_answer',
    prompt,
    points: question.points,
    options: [],
    correctOptionIndex: null,
    expectedKeywords,
  };
}

export async function createAssessment(input: {
  title: string;
  description: string;
  durationMinutes: number;
  passingScorePercent: number;
  questions: AssessmentQuestionDraft[];
}): Promise<{ assessmentId: string }> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!input || typeof input !== 'object') throw new Error('Assessment details are required.');
  const title = trimString(input.title);
  const description = trimString(input.description);
  if (!title || title.length > 120) {
    throw new Error('Assessment title is required and must be 120 characters or fewer.');
  }
  if (description.length > 500) {
    throw new Error('Assessment description must be 500 characters or fewer.');
  }
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 5 || input.durationMinutes > 180) {
    throw new Error('Duration must be between 5 and 180 minutes.');
  }
  if (
    !Number.isInteger(input.passingScorePercent) ||
    input.passingScorePercent < 1 ||
    input.passingScorePercent > 100
  ) {
    throw new Error('Passing score must be between 1 and 100 percent.');
  }
  if (!Array.isArray(input.questions) || input.questions.length < 1 || input.questions.length > 50) {
    throw new Error('An assessment must contain between 1 and 50 questions.');
  }

  await connectDB();
  const assessment = await Assessment.create({
    recruiterUserId: session.user.id,
    title,
    description,
    durationMinutes: input.durationMinutes,
    passingScorePercent: input.passingScorePercent,
    questions: input.questions.map((question) => ({
      questionId: randomUUID(),
      ...validateQuestion(question),
    })),
  });
  return { assessmentId: assessment._id.toString() };
}

export async function getRecruiterAssessments(): Promise<AssessmentBuilderItem[]> {
  const { session } = await requireRoleSession(
    ['recruiter'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const assessments = await Assessment.find({ recruiterUserId: session.user.id })
    .sort({ createdAt: -1 })
    .lean();
  return assessments.map((assessment) => ({
    id: assessment._id.toString(),
    title: assessment.title,
    description: assessment.description,
    durationMinutes: assessment.durationMinutes,
    passingScorePercent: assessment.passingScorePercent,
    questions: assessment.questions.map((question) => ({
      localId: question.questionId,
      questionId: question.questionId,
      type: question.type,
      prompt: question.prompt,
      points: question.points,
      options: question.options,
      correctOptionIndex: question.correctOptionIndex,
      expectedKeywords: question.expectedKeywords,
    })),
    createdAt: assessment.createdAt.toISOString(),
  }));
}

export async function startAssessmentAttempt(
  pipelineId: string
): Promise<AssessmentAttemptItem> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Assessment invitation not found.');
  await connectDB();

  let pipeline = await HiringPipeline.findOne({
    _id: new Types.ObjectId(pipelineId),
    candidateUserId: session.user.id,
  }).lean<AssessmentPipelineSnapshot | null>();
  if (!pipeline?.assessmentId) throw new Error('Assessment invitation not found.');

  const assessment = await Assessment.findOne({
    _id: new Types.ObjectId(pipeline.assessmentId),
    recruiterUserId: pipeline.recruiterUserId,
  }).lean();
  if (!assessment) throw new Error('The assessment is no longer available.');

  if (
    pipeline.status === 'no_show' &&
    pipeline.track === 'assessment_first' &&
    pipeline.assessmentAttempt.startedAt &&
    pipeline.assessmentAttempt.expiresAt &&
    !pipeline.assessmentAttempt.submittedAt
  ) {
    await HiringPipeline.updateOne(
      {
        _id: pipeline._id,
        candidateUserId: session.user.id,
        status: 'no_show',
        'assessmentAttempt.startedAt': pipeline.assessmentAttempt.startedAt,
        'assessmentAttempt.expiresAt': pipeline.assessmentAttempt.expiresAt,
        'assessmentAttempt.submittedAt': null,
      },
      { $set: { status: 'assessment_in_progress', updatedAt: new Date() } }
    );
    pipeline = await HiringPipeline.findOne({
      _id: pipeline._id,
      candidateUserId: session.user.id,
    }).lean<AssessmentPipelineSnapshot | null>();
  }

  if (pipeline?.status === 'slot_selected') {
    const startedAt = pipeline.assessmentAttempt.startedAt || new Date();
    const expiresAt =
      pipeline.assessmentAttempt.expiresAt ||
      new Date(startedAt.getTime() + assessment.durationMinutes * 60_000);
    const now = new Date();
    await HiringPipeline.findOneAndUpdate(
      {
        _id: pipeline._id,
        candidateUserId: session.user.id,
        status: 'slot_selected',
      },
      {
        $set: {
          status: 'assessment_in_progress',
          'assessmentAttempt.startedAt': startedAt,
          'assessmentAttempt.expiresAt': expiresAt,
          updatedAt: now,
        },
      }
    );
    pipeline = await HiringPipeline.findOne({
      _id: pipeline._id,
      candidateUserId: session.user.id,
    }).lean<AssessmentPipelineSnapshot | null>();
  }

  if (!pipeline || !pipeline.assessmentAttempt.startedAt || !pipeline.assessmentAttempt.expiresAt) {
    throw new Error('This assessment is not ready to start.');
  }
  const savedResult = serializeResult(
    pipeline.assessmentAttempt,
    assessment.passingScorePercent
  );
  if (pipeline.status !== 'assessment_in_progress' && !savedResult) {
    throw new Error(
      `This assessment cannot be opened while the hiring pipeline is "${pipeline.status}".`
    );
  }

  return {
    pipelineId: pipeline._id.toString(),
    title: assessment.title,
    description: assessment.description,
    durationMinutes: assessment.durationMinutes,
    passingScorePercent: assessment.passingScorePercent,
    startedAt: pipeline.assessmentAttempt.startedAt.toISOString(),
    expiresAt: pipeline.assessmentAttempt.expiresAt.toISOString(),
    questions: assessment.questions.map(serializeQuestion),
    result: savedResult,
  };
}

export async function submitAssessmentAttempt(
  pipelineId: string,
  answers: AssessmentAnswerDraft[],
  autoSubmit = false
): Promise<AssessmentResultItem> {
  const { session } = await requireRoleSession(['candidate']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Assessment attempt not found.');
  if (!Array.isArray(answers) || answers.length > 50) {
    throw new Error('Invalid assessment answers.');
  }
  await connectDB();

  const id = new Types.ObjectId(pipelineId);
  const pipeline = await HiringPipeline.findOne({
    _id: id,
    candidateUserId: session.user.id,
  }).lean<AssessmentPipelineSnapshot | null>();
  if (!pipeline?.assessmentId) throw new Error('Assessment attempt not found.');
  const priorResult = serializeResult(pipeline.assessmentAttempt);
  if (pipeline.status === 'assessment_completed' && priorResult) return priorResult;
  const expiresAt = pipeline.assessmentAttempt.expiresAt;
  if (
    pipeline.status !== 'assessment_in_progress' ||
    !expiresAt ||
    !pipeline.assessmentAttempt.startedAt
  ) {
    throw new Error('This assessment is not accepting submissions.');
  }

  const now = new Date();
  if (now.getTime() > expiresAt.getTime() + 10_000) {
    throw new Error('The submission window has expired.');
  }
  if (autoSubmit && now.getTime() < expiresAt.getTime()) {
    throw new Error('The assessment cannot be auto-submitted before its deadline.');
  }

  const assessment = await Assessment.findOne({
    _id: new Types.ObjectId(pipeline.assessmentId),
    recruiterUserId: pipeline.recruiterUserId,
  }).lean();
  if (!assessment) throw new Error('The assessment is no longer available.');

  const answersById = new Map<string, AssessmentAnswerDraft>();
  for (const answer of answers) {
    if (
      !answer ||
      typeof answer.questionId !== 'string' ||
      answersById.has(answer.questionId)
    ) {
      throw new Error('Each assessment question can only be answered once.');
    }
    answersById.set(answer.questionId, answer);
  }
  const questionIds = new Set(assessment.questions.map((question) => question.questionId));
  if ([...answersById.keys()].some((questionId) => !questionIds.has(questionId))) {
    throw new Error('The submission contains an unknown question.');
  }

  const gradedAnswers: IPipelineAnswer[] = assessment.questions.map((question) => {
    const submitted = answersById.get(question.questionId);
    if (question.type === 'mcq') {
      const selected = submitted?.selectedOptionIndex;
      if (
        selected !== undefined &&
        (!Number.isInteger(selected) || selected < 0 || selected >= question.options.length)
      ) {
        throw new Error('A multiple-choice answer is invalid.');
      }
      return {
        questionId: question.questionId,
        selectedOptionIndex: selected ?? null,
        writtenAnswer: '',
        pointsAwarded: selected === question.correctOptionIndex ? question.points : 0,
        isGraded: true,
      };
    }

    const writtenAnswer =
      typeof submitted?.writtenAnswer === 'string'
        ? submitted.writtenAnswer.slice(0, 5000)
        : '';
    const normalizedAnswer = writtenAnswer.toLowerCase();
    const normalizedKeywords = question.expectedKeywords
      .map((keyword) => keyword.trim().toLowerCase())
      .filter(Boolean);
    const matchedKeywords = normalizedKeywords.filter((keyword) =>
      normalizedAnswer.includes(keyword)
    );
    const pointsAwarded =
      normalizedKeywords.length === 0
        ? 0
        : Math.round(question.points * (matchedKeywords.length / normalizedKeywords.length));
    return {
      questionId: question.questionId,
      selectedOptionIndex: null,
      writtenAnswer,
      pointsAwarded,
      isGraded: false,
    };
  });
  const scoreEarned = gradedAnswers.reduce((total, answer) => total + answer.pointsAwarded, 0);
  const maxScore = assessment.questions.reduce((total, question) => total + question.points, 0);
  const percentage = maxScore === 0 ? 0 : Math.round((scoreEarned / maxScore) * 100);
  const result: AssessmentResultItem = {
    scoreEarned,
    maxScore,
    percentage,
    passed: percentage >= assessment.passingScorePercent,
    passingScorePercent: assessment.passingScorePercent,
    gradingStatus: gradedAnswers.every((answer) => answer.isGraded)
      ? 'graded'
      : 'pending_review',
    autoSubmitted: now.getTime() >= expiresAt.getTime(),
    submittedAt: now.toISOString(),
    answers: gradedAnswers.map((answer) => ({
      questionId: answer.questionId,
      ...(answer.selectedOptionIndex === null
        ? {}
        : { selectedOptionIndex: answer.selectedOptionIndex }),
      ...(answer.writtenAnswer ? { writtenAnswer: answer.writtenAnswer } : {}),
      pointsAwarded: answer.pointsAwarded,
      isGraded: answer.isGraded === true,
    })),
  };

  const updated = await HiringPipeline.findOneAndUpdate(
    {
      _id: id,
      candidateUserId: session.user.id,
      status: 'assessment_in_progress',
      'assessmentAttempt.submittedAt': null,
      'assessmentAttempt.expiresAt': expiresAt,
    },
    {
      $set: {
        status: 'assessment_completed',
        'assessmentAttempt.submittedAt': now,
        'assessmentAttempt.autoSubmitted': result.autoSubmitted,
        'assessmentAttempt.answers': gradedAnswers,
        'assessmentAttempt.earnedPoints': scoreEarned,
        'assessmentAttempt.totalPoints': maxScore,
        'assessmentAttempt.score': scoreEarned,
        'assessmentAttempt.scoreEarned': scoreEarned,
        'assessmentAttempt.maxScore': maxScore,
        'assessmentAttempt.percentage': percentage,
        'assessmentAttempt.passed': result.passed,
        'assessmentAttempt.isGraded': gradedAnswers.length > 0 &&
          gradedAnswers.every((answer) => answer.isGraded === true),
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean<AssessmentPipelineSnapshot | null>();
  if (!updated) {
    const current = await HiringPipeline.findOne({
      _id: id,
      candidateUserId: session.user.id,
    }).lean<AssessmentPipelineSnapshot | null>();
    const savedResult = current
      ? serializeResult(current.assessmentAttempt, assessment.passingScorePercent)
      : null;
    if (savedResult) return savedResult;
    throw new Error('The assessment attempt changed before the submission was saved.');
  }

  await createNotification({
    recipientUserId: updated.recruiterUserId,
    type: 'hiring_update',
    title: 'Assessment Completed',
    message: `${session.user.name || 'A candidate'} completed an assessment with a score of ${percentage}%.`,
    actorCompanyName: '',
    linkUrl: '/recruiter/pipeline',
    dedupeKey: `assessment_completed:${pipelineId}`,
  });
  return result;
}

export async function updateAssessmentManualScore(
  pipelineId: string,
  questionId: string,
  pointsAwarded: number
): Promise<AssessmentResultItem> {
  const { session } = await requireRoleSession(['recruiter']);
  if (!Types.ObjectId.isValid(pipelineId)) throw new Error('Hiring pipeline not found.');
  if (!Number.isInteger(pointsAwarded)) {
    throw new Error('Manual points must be a whole number.');
  }
  await connectDB();

  const id = new Types.ObjectId(pipelineId);
  const pipeline = await HiringPipeline.findOne({
    _id: id,
    recruiterUserId: session.user.id,
  }).lean<AssessmentPipelineSnapshot | null>();
  if (!pipeline) throw new Error('Hiring pipeline not found.');
  if (!pipeline.assessmentId || !Types.ObjectId.isValid(pipeline.assessmentId)) {
    throw new Error('This hiring pipeline has no valid assigned assessment.');
  }
  if (!pipeline.assessmentAttempt.submittedAt) {
    throw new Error('The candidate has not submitted this assessment yet.');
  }
  if (!pipeline.assessmentAttempt.answers.some((answer) => answer.questionId === questionId)) {
    throw new Error('The submitted assessment answer could not be found.');
  }
  const assessment = await Assessment.findOne({
    _id: new Types.ObjectId(pipeline.assessmentId),
    recruiterUserId: session.user.id,
  }).lean();
  if (!assessment) {
    throw new Error('The assigned assessment definition could not be found.');
  }
  const question = assessment.questions.find((item) => item.questionId === questionId);
  if (!question || question.type !== 'short_answer') {
    throw new Error('Manual score must be within the points available for a written question.');
  }
  const awardedPoints = Math.max(0, Math.min(pointsAwarded, question.points));

  const answers = pipeline.assessmentAttempt.answers.map((answer) => {
    if (answer.questionId === questionId) {
      return { ...answer, pointsAwarded: awardedPoints, isGraded: true };
    }
    return {
      ...answer,
      isGraded: answer.isGraded ?? typeof answer.pointsAwarded === 'number',
    };
  });
  if (!answers.some((answer) => answer.questionId === questionId)) {
    throw new Error('The candidate did not submit an answer for this question.');
  }
  const answersById = new Map(answers.map((answer) => [answer.questionId, answer]));
  const earnedPoints = answers.reduce((total, answer) => total + answer.pointsAwarded, 0);
  const totalPoints = assessment.questions.reduce((total, item) => total + item.points, 0);
  const percentage =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passed = percentage >= assessment.passingScorePercent;
  const allQuestionsGraded = assessment.questions.every((assessmentQuestion) => {
    const answer = answersById.get(assessmentQuestion.questionId);
    return Boolean(
      answer &&
        (answer.isGraded === true ||
          (answer.isGraded === undefined &&
            typeof answer.pointsAwarded === 'number'))
    );
  });
  const now = new Date();
  const updated = await HiringPipeline.findOneAndUpdate(
    {
      _id: id,
      recruiterUserId: session.user.id,
      'assessmentAttempt.submittedAt': pipeline.assessmentAttempt.submittedAt,
      updatedAt: pipeline.updatedAt,
    },
    {
      $set: {
        'assessmentAttempt.answers': answers,
        'assessmentAttempt.earnedPoints': earnedPoints,
        'assessmentAttempt.totalPoints': totalPoints,
        'assessmentAttempt.score': earnedPoints,
        'assessmentAttempt.scoreEarned': earnedPoints,
        'assessmentAttempt.maxScore': totalPoints,
        'assessmentAttempt.percentage': percentage,
        'assessmentAttempt.passed': passed,
        'assessmentAttempt.isGraded': allQuestionsGraded,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  ).lean<AssessmentPipelineSnapshot | null>();
  if (!updated) throw new Error('The assessment result changed; reload and try again.');

  const result = serializeResult(
    updated.assessmentAttempt,
    assessment.passingScorePercent
  );
  if (!result) throw new Error('Unable to load the updated assessment result.');
  try {
    await createNotification({
      recipientUserId: updated.candidateUserId,
      candidateId: updated.candidateUserId,
      pipelineId,
      type: 'hiring_update',
      title: 'Assessment Score Updated',
      message: `Your written assessment score was reviewed. Your current result is ${percentage}%.`,
      linkUrl: '/candidate/invitations',
      dedupeKey: `assessment_review:${pipelineId}`,
    });
  } catch (notificationError) {
    console.error('[assessment score notification]', {
      pipelineId,
      candidateId: updated.candidateUserId,
      error: notificationError,
    });
  }
  revalidatePath('/candidate');
  revalidatePath('/candidate/invitations');
  revalidatePath('/recruiter/pipeline');
  return result;
}
