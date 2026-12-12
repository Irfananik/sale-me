import mongoose, { Schema, Model, Document, Types } from 'mongoose';

export interface IFeedbackNote extends Document {
  candidateId: Types.ObjectId;
  recruiterId?: Types.ObjectId;
  recruiterName: string;
  companyName: string;
  comment: string;
  isFlagged: boolean;
  createdAt: Date;
}

const FeedbackNoteSchema = new Schema<IFeedbackNote>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'CandidateProfile', required: true, index: true },
    recruiterId: { type: Schema.Types.ObjectId, ref: 'User' },
    recruiterName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    comment: { type: String, required: true, trim: true },
    isFlagged: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const FeedbackNote: Model<IFeedbackNote> =
  mongoose.models.FeedbackNote ||
  mongoose.model<IFeedbackNote>('FeedbackNote', FeedbackNoteSchema);

export type InviteStatus = 'pending' | 'accepted' | 'declined';

export interface IInterviewInvite extends Document {
  candidateId: Types.ObjectId;
  recruiterId?: Types.ObjectId;
  recruiterName: string;
  companyName: string;
  jobRole: string;
  message: string;
  status: InviteStatus;
  createdAt: Date;
}

const InterviewInviteSchema = new Schema<IInterviewInvite>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'CandidateProfile', required: true, index: true },
    recruiterId: { type: Schema.Types.ObjectId, ref: 'User' },
    recruiterName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    jobRole: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

export const InterviewInvite: Model<IInterviewInvite> =
  mongoose.models.InterviewInvite ||
  mongoose.model<IInterviewInvite>('InterviewInvite', InterviewInviteSchema);