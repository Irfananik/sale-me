import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { HiringPipelineStatus, HiringTrack } from '@/types';

export interface IPipelineSlot {
  slotId: string;
  startAt: Date;
  endAt: Date;
  isBooked: boolean;
}

export interface IPipelineAnswer {
  questionId: string;
  selectedOptionIndex: number | null;
  writtenAnswer: string;
  pointsAwarded: number;
  isGraded?: boolean;
}

export interface IPipelineAssessmentAttempt {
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
}

export interface ISelectedPipelineSlot {
  slotId: string;
  startAt: Date;
  endAt: Date;
}

export interface IHiringConfirmation {
  recruiterConfirmedAt: Date | null;
  candidateConfirmedAt: Date | null;
  outcomeReason: string;
}

export interface IInterviewDetails {
  meetingUrl: string;
  locationOrPlatform: string;
  formalMessage: string;
  sharedAt: Date | null;
  completedAt?: Date | null;
}

export interface IInterviewHistoryRound {
  round: number;
  scheduledAt?: Date;
  platform?: string;
  meetingLink?: string;
  formalMessage?: string;
  completedAt: Date;
}

export interface IHiringPipeline extends Document {
  recruiterUserId: string;
  candidateUserId: string;
  companyName: string;
  roleTitle: string;
  track: HiringTrack;
  assessmentId: string | null;
  status: HiringPipelineStatus;
  currentRound?: number;
  interviewHistory?: IInterviewHistoryRound[];
  proposedSlots: IPipelineSlot[];
  selectedSlot: ISelectedPipelineSlot | null;
  assessmentAttempt: IPipelineAssessmentAttempt;
  hiringConfirmation: IHiringConfirmation;
  interviewDetails: IInterviewDetails;
  interviewStartedAt: Date | null;
  interviewCompletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PipelineSlotSchema = new Schema<IPipelineSlot>(
  {
    slotId: { type: String, required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    isBooked: { type: Boolean, default: false },
  },
  { _id: false }
);

const PipelineAnswerSchema = new Schema<IPipelineAnswer>(
  {
    questionId: { type: String, required: true },
    selectedOptionIndex: { type: Number, default: null },
    writtenAnswer: { type: String, default: '' },
    pointsAwarded: { type: Number, default: 0 },
    isGraded: { type: Boolean },
  },
  { _id: false }
);

const AssessmentAttemptSchema = new Schema<IPipelineAssessmentAttempt>(
  {
    startedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    autoSubmitted: { type: Boolean, default: false },
    answers: { type: [PipelineAnswerSchema], default: [] },
    earnedPoints: { type: Number, default: null },
    totalPoints: { type: Number, default: null },
    score: { type: Number, default: null },
    scoreEarned: { type: Number, default: null },
    maxScore: { type: Number, default: null },
    percentage: { type: Number, default: null },
    passed: { type: Boolean, default: null },
    isGraded: { type: Boolean, default: false },
  },
  { _id: false }
);

const SelectedPipelineSlotSchema = new Schema<ISelectedPipelineSlot>(
  {
    slotId: { type: String, required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
  },
  { _id: false }
);

const HiringConfirmationSchema = new Schema<IHiringConfirmation>(
  {
    recruiterConfirmedAt: { type: Date, default: null },
    candidateConfirmedAt: { type: Date, default: null },
    outcomeReason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false }
);

const InterviewDetailsSchema = new Schema<IInterviewDetails>(
  {
    meetingUrl: { type: String, trim: true, default: '' },
    locationOrPlatform: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Google Meet',
    },
    formalMessage: { type: String, trim: true, maxlength: 600, default: '' },
    sharedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { _id: false }
);

const InterviewHistoryRoundSchema = new Schema<IInterviewHistoryRound>(
  {
    round: { type: Number, required: true },
    scheduledAt: { type: Date },
    platform: { type: String, trim: true },
    meetingLink: { type: String, trim: true },
    formalMessage: { type: String, trim: true },
    completedAt: { type: Date, required: true },
  },
  { _id: false }
);

const HiringPipelineSchema = new Schema<IHiringPipeline>({
  recruiterUserId: { type: String, required: true, index: true },
  candidateUserId: { type: String, required: true, index: true },
  companyName: { type: String, required: true, trim: true },
  roleTitle: { type: String, required: true, trim: true },
  track: { type: String, enum: ['assessment_first', 'direct_interview'], required: true },
  assessmentId: { type: String, default: null },
  status: {
    type: String,
    enum: [
      'invited',
      'slot_selected',
      'assessment_in_progress',
      'assessment_completed',
      'interview_slots_proposed',
      'interview_scheduled',
      'interview_completed',
      'offer_sent',
      'hired',
      'rejected',
      'no_show',
    ],
    default: 'invited',
    index: true,
  },
  currentRound: { type: Number, default: 1 },
  interviewHistory: { type: [InterviewHistoryRoundSchema], default: [] },
  proposedSlots: { type: [PipelineSlotSchema], default: [] },
  selectedSlot: { type: SelectedPipelineSlotSchema, default: null },
  assessmentAttempt: { type: AssessmentAttemptSchema, default: () => ({}) },
  hiringConfirmation: { type: HiringConfirmationSchema, default: () => ({}) },
  interviewDetails: { type: InterviewDetailsSchema, default: () => ({}) },
  interviewStartedAt: { type: Date, default: null },
  interviewCompletedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

HiringPipelineSchema.index({ candidateUserId: 1, status: 1, updatedAt: -1 });
HiringPipelineSchema.index({ recruiterUserId: 1, status: 1, updatedAt: -1 });

export const HiringPipeline: Model<IHiringPipeline> =
  mongoose.models.HiringPipeline ||
  mongoose.model<IHiringPipeline>('HiringPipeline', HiringPipelineSchema);
