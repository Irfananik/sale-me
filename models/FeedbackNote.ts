import mongoose, { Schema, Model, Document, Types } from 'mongoose';
import type { CommunicationSenderRole } from '@/types';

export interface IFeedbackReply {
  senderRole: CommunicationSenderRole;
  senderName: string;
  message: string;
  createdAt: Date;
}

export interface IFeedbackNote extends Document {
  candidateId: Types.ObjectId;
  recruiterId?: string;
  recruiterName: string;
  companyName: string;
  comment: string;
  replies: IFeedbackReply[];
  isFlagged: boolean;
  isReadByCandidate: boolean;
  isReadByRecruiter: boolean;
  createdAt: Date;
}

const ReplySchema = new Schema<IFeedbackReply>(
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

const FeedbackNoteSchema = new Schema<IFeedbackNote>(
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
    comment: { type: String, required: true, trim: true },
    replies: { type: [ReplySchema], default: [] },
    isFlagged: { type: Boolean, default: false },
    isReadByCandidate: { type: Boolean, default: false },
    isReadByRecruiter: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const FeedbackNote: Model<IFeedbackNote> =
  mongoose.models.FeedbackNote ||
  mongoose.model<IFeedbackNote>('FeedbackNote', FeedbackNoteSchema);
