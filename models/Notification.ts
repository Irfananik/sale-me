import mongoose, { Schema, type Model } from 'mongoose';
import type { NotificationType } from '@/types';

export interface INotification {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl: string;
  actorCompanyName: string;
  isRead: boolean;
  dedupeKey: string;
  pipelineId?: string;
  candidateId?: string;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>({
  recipientUserId: { type: String, required: true, index: true },
  type: {
    type: String,
    enum: [
      'profile_visit',
      'invite_received',
      'assessment_assigned',
      'deadline_reminder',
      'deadline_missed',
      'hiring_update',
      'news_posted',
      'message',
      'admin_message',
    ],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  linkUrl: { type: String, trim: true, default: '' },
  actorCompanyName: { type: String, trim: true, default: '' },
  isRead: { type: Boolean, default: false, index: true },
  dedupeKey: { type: String, trim: true, default: '' },
  pipelineId: { type: String, trim: true },
  candidateId: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

NotificationSchema.index(
  { recipientUserId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $gt: '' } } }
);

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);
