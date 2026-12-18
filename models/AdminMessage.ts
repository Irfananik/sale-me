import mongoose, { Model, Schema, Document } from 'mongoose';
import type { CommunicationSenderRole } from '@/types';

export type AdminMessageUserRole = Exclude<CommunicationSenderRole, 'admin'>;

export interface IAdminMessageReply {
  senderRole: CommunicationSenderRole;
  senderName: string;
  message: string;
  createdAt: Date;
}

export interface IAdminMessage extends Document {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: AdminMessageUserRole;
  subject: string;
  reason: string;
  initiatedBy: 'admin' | 'user';
  status: 'open' | 'resolved';
  isUrgent: boolean;
  isReadByUser: boolean;
  isReadByAdmin: boolean;
  replies: IAdminMessageReply[];
  createdAt: Date;
  updatedAt: Date;
}

const AdminMessageReplySchema = new Schema<IAdminMessageReply>(
  {
    senderRole: {
      type: String,
      enum: ['admin', 'candidate', 'recruiter'],
      required: true,
    },
    senderName: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const AdminMessageSchema = new Schema<IAdminMessage>(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true, trim: true },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    userRole: { type: String, enum: ['candidate', 'recruiter'], required: true },
    subject: { type: String, required: true, trim: true },
    reason: { type: String, default: 'Platform Notice', trim: true },
    initiatedBy: { type: String, enum: ['admin', 'user'], default: 'admin' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    isUrgent: { type: Boolean, default: false },
    isReadByUser: { type: Boolean, default: false },
    isReadByAdmin: { type: Boolean, default: true },
    replies: { type: [AdminMessageReplySchema], default: [] },
  },
  { timestamps: true }
);

AdminMessageSchema.index({ updatedAt: -1 });

export const AdminMessage: Model<IAdminMessage> =
  mongoose.models.AdminMessage ||
  mongoose.model<IAdminMessage>('AdminMessage', AdminMessageSchema);
