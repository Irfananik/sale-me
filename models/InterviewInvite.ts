import mongoose, { Schema, Model, Document, Types } from 'mongoose';
import type { CommunicationSenderRole } from '@/types';

export type InviteStatus = 'pending' | 'accepted' | 'declined';

export interface IInterviewReply {
  senderRole: CommunicationSenderRole;
  senderName: string;
  message: string;
  createdAt: Date;
}

export interface IInterviewInvite extends Document {
  candidateId: Types.ObjectId;
  recruiterId?: string;
  recruiterName: string;
  companyName: string;
  jobRole: string;
  message: string;
  status: InviteStatus;
  hiddenForCandidate: boolean;
  isReadByCandidate: boolean;
  isReadByRecruiter: boolean;
  replies: IInterviewReply[];
  createdAt: Date;
}

const ReplySchema = new Schema<IInterviewReply>(
  {
    senderRole: {
      type: String,
      enum: ['candidate', 'recruiter', 'admin'],
      required: true,
    },
    senderName: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const InterviewInviteSchema = new Schema<IInterviewInvite>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: 'CandidateProfile',
      required: true,
      index: true,
    },
    recruiterId: { type: String, default: '', index: true },
    recruiterName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    jobRole: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
    hiddenForCandidate: { type: Boolean, default: false },
    isReadByCandidate: { type: Boolean, default: false },
    isReadByRecruiter: { type: Boolean, default: true },
    replies: { type: [ReplySchema], default: [] },
  },
  { timestamps: true }
);

export const InterviewInvite: Model<IInterviewInvite> =
  mongoose.models.InterviewInvite ||
  mongoose.model<IInterviewInvite>('InterviewInvite', InterviewInviteSchema);
